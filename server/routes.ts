import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import fsSync from "fs";
import { PDFExtract } from "pdf.js-extract";
import OpenAI from "openai";
import { setupWhatsApp, disconnectWhatsApp, clearSession, getSocket, refreshContactProfilePhotos, sendDocument } from "./baileys";
import { mercadoPagoService } from "./mercadoPagoService";
import { objectStorageClient, ObjectStorageService } from "./replit_integrations/object_storage";

// Helper to parse object storage path
function parseObjectPath(pathStr: string): { bucketName: string; objectName: string } {
  if (!pathStr.startsWith("/")) {
    pathStr = `/${pathStr}`;
  }
  const pathParts = pathStr.split("/");
  if (pathParts.length < 3) {
    throw new Error("Invalid path: must contain at least a bucket name");
  }
  const bucketName = pathParts[1];
  const objectName = pathParts.slice(2).join("/");
  return { bucketName, objectName };
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Apenas arquivos PDF ou imagens (JPG, PNG) são permitidos'));
    }
  }
});

// Upload for sending files to WhatsApp (supports more file types)
const whatsappUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 16 * 1024 * 1024 }, // 16MB limit for WhatsApp
  fileFilter: (_req, file, cb) => {
    // Allow common document types for WhatsApp
    const allowedTypes = [
      'application/pdf',
      'image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'image/gif',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain'
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Tipo de arquivo não suportado'));
    }
  }
});

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key";

const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token == null) return res.sendStatus(401);

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Auto-reconnect WhatsApp sessions on server startup (non-blocking)
  setTimeout(async () => {
    try {
      const sessions = await storage.getAllSessions();
      for (const session of sessions) {
        if (session.status === 'connected') {
          console.log(`[Baileys] Auto-reconnecting WhatsApp for user ${session.userId}`);
          setupWhatsApp(session.userId).catch(err => {
            console.error(`[Baileys] Failed to reconnect user ${session.userId}:`, err);
          });
        }
      }
    } catch (err) {
      console.error('[Baileys] Error auto-reconnecting sessions:', err);
    }
  }, 3000);

  // Auth Routes
  app.post(api.auth.register.path, async (req, res) => {
    try {
      const input = api.auth.register.input.parse(req.body);
      
      const existingUser = await storage.getUserByEmail(input.email);
      if (existingUser) {
        return res.status(400).json({ message: "Email already registered" });
      }

      const hashedPassword = await bcrypt.hash(input.password, 10);
      const user = await storage.createUser({ ...input, password: hashedPassword });
      
      await storage.createSession(user.id);

      const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET);
      res.status(201).json({ user, token });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.auth.login.path, async (req, res) => {
    try {
      const { email, password } = req.body;
      const user = await storage.getUserByEmail(email);
      
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET);
      res.json({ user, token });
    } catch (err) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.auth.me.path, authenticateToken, async (req: any, res) => {
    const user = await storage.getUser(req.user.id);
    if (!user) return res.sendStatus(404);
    res.json(user);
  });

  app.patch(api.users.update.path, authenticateToken, async (req: any, res) => {
    try {
      console.log('[Update User] Received data:', JSON.stringify(req.body));
      const input = api.users.update.input.parse(req.body);
      console.log('[Update User] Parsed input:', JSON.stringify(input));
      const user = await storage.updateUser(req.user.id, input);
      console.log('[Update User] User updated successfully');
      res.json(user);
    } catch (err: any) {
      console.error('[Update User] Error:', err);
      res.status(400).json({ message: err.message || "Invalid input" });
    }
  });

  // Menu Upload Route - Uses Object Storage for persistence
  app.post('/api/users/menu', authenticateToken, upload.single('file'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Nenhum arquivo enviado' });
      }

      const userId = req.user.id;
      const file = req.file;
      
      // Delete old menu from object storage if exists
      const user = await storage.getUser(userId);
      if (user?.menuObjectKey) {
        try {
          const objectStorageService = new ObjectStorageService();
          const privateDir = objectStorageService.getPrivateObjectDir();
          const { bucketName, objectName } = parseObjectPath(`${privateDir}/${user.menuObjectKey}`);
          const bucket = objectStorageClient.bucket(bucketName);
          await bucket.file(objectName).delete();
          console.log(`[Menu] Deleted old menu from object storage: ${user.menuObjectKey}`);
        } catch (err) {
          console.log('[Menu] Old object not found or already deleted');
        }
      }
      
      // Upload to Object Storage
      const objectStorageService = new ObjectStorageService();
      const privateDir = objectStorageService.getPrivateObjectDir();
      const ext = path.extname(file.originalname);
      const objectKey = `menus/menu_${userId}_${Date.now()}${ext}`;
      const fullPath = `${privateDir}/${objectKey}`;
      
      const { bucketName, objectName } = parseObjectPath(fullPath);
      const bucket = objectStorageClient.bucket(bucketName);
      const objectFile = bucket.file(objectName);
      
      await objectFile.save(file.buffer, {
        contentType: file.mimetype,
        metadata: {
          originalName: file.originalname,
          userId: userId.toString(),
        }
      });
      
      console.log(`[Menu] Uploaded to object storage: ${objectKey}`);
      
      // Update user with menu info (object storage key instead of file path)
      const updatedUser = await storage.updateUser(userId, {
        menuObjectKey: objectKey,
        menuFileName: file.originalname,
        menuMimeType: file.mimetype,
        menuFilePath: null, // Clear deprecated field
      });
      
      console.log(`[Menu] Uploaded menu for user ${userId}: ${file.originalname}`);
      res.json(updatedUser);
    } catch (err: any) {
      console.error('[Menu] Upload error:', err);
      res.status(500).json({ message: err.message || 'Erro ao fazer upload do cardápio' });
    }
  });

  // Delete Menu Route
  app.delete('/api/users/menu', authenticateToken, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      
      // Delete from object storage if exists
      if (user?.menuObjectKey) {
        try {
          const objectStorageService = new ObjectStorageService();
          const privateDir = objectStorageService.getPrivateObjectDir();
          const { bucketName, objectName } = parseObjectPath(`${privateDir}/${user.menuObjectKey}`);
          const bucket = objectStorageClient.bucket(bucketName);
          await bucket.file(objectName).delete();
          console.log(`[Menu] Deleted from object storage: ${user.menuObjectKey}`);
        } catch (err) {
          console.log('[Menu] Object not found or already deleted');
        }
      }
      
      // Clear menu info from user
      const updatedUser = await storage.updateUser(userId, {
        menuFilePath: null,
        menuFileName: null,
        menuMimeType: null,
        menuObjectKey: null,
      });
      
      console.log(`[Menu] Deleted menu for user ${userId}`);
      res.json(updatedUser);
    } catch (err: any) {
      console.error('[Menu] Delete error:', err);
      res.status(500).json({ message: err.message || 'Erro ao remover cardápio' });
    }
  });

  // WhatsApp Routes - Baileys
  app.get(api.whatsapp.status.path, authenticateToken, async (req: any, res) => {
    const userId = req.user.id;
    
    let session = await storage.getSession(userId);
    if (!session) {
      session = await storage.createSession(userId);
    }

    return res.json({ 
      status: session.status, 
      qrCode: session.qrCode || undefined 
    });
  });

  app.post(api.whatsapp.connect.path, authenticateToken, async (req: any, res) => {
    const userId = req.user.id;
    console.log(`[WhatsApp] Connect request for user ${userId}, NODE_ENV: ${process.env.NODE_ENV}`);

    try {
      let session = await storage.getSession(userId);
      console.log(`[WhatsApp] Current session: ${session ? session.status : 'none'}`);
      
      if (!session) {
        session = await storage.createSession(userId);
        console.log(`[WhatsApp] Created new session for user ${userId}`);
      }

      if (session.status === "connected") {
        console.log(`[WhatsApp] User ${userId} already connected`);
        return res.json({ status: "connected" });
      }

      console.log(`[WhatsApp] Clearing session for user ${userId}, current status: ${session.status}`);
      
      // Clear old session and auth files to generate fresh QR code
      await clearSession(userId);
      console.log(`[WhatsApp] Session cleared for user ${userId}`);
      
      console.log(`[WhatsApp] Starting new WhatsApp session for user ${userId}`);
      
      // Start new WhatsApp session
      await setupWhatsApp(userId);
      console.log(`[WhatsApp] setupWhatsApp completed for user ${userId}`);
      
      // Wait for QR code to be generated
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      session = await storage.getSession(userId);
      console.log(`[WhatsApp] Session after setup for user ${userId}: ${session?.status}, hasQR: ${!!session?.qrCode}`);
      
      res.json({ 
        status: session?.status || "connecting", 
        qrCode: session?.qrCode || undefined 
      });
    } catch (error: any) {
      console.error("[WhatsApp] Error connecting:", error);
      console.error("[WhatsApp] Error stack:", error.stack);
      res.status(500).json({ message: error.message || "Failed to connect" });
    }
  });

  app.post(api.whatsapp.disconnect.path, authenticateToken, async (req: any, res) => {
    const userId = req.user.id;

    try {
      await disconnectWhatsApp(userId);
      res.json({ success: true });
    } catch (error) {
      res.json({ success: false });
    }
  });

  // Refresh contact profile photos
  app.post("/api/contacts/refresh-photos", authenticateToken, async (req: any, res) => {
    const userId = req.user.id;

    try {
      const updated = await refreshContactProfilePhotos(userId);
      res.json({ success: true, updated });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  // Dashboard Stats
  app.get(api.dashboard.stats.path, authenticateToken, async (req: any, res) => {
    const conversations = await storage.getConversations(req.user.id);
    
    const activeChats = conversations.length;
    let totalMessages = 0;
    let aiPaused = 0;

    for (const c of conversations) {
      if (c.aiPaused) aiPaused++;
      const msgs = await storage.getMessages(c.id);
      totalMessages += msgs.length;
    }

    res.json({ activeChats, totalMessages, aiPaused });
  });

  // Customer Segments (Active, New, Inactive)
  app.get(api.dashboard.customerSegments.path, authenticateToken, async (req: any, res) => {
    const userId = req.user.id;
    const conversations = await storage.getConversations(userId);
    
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    const active: any[] = [];
    const newClients: any[] = [];
    const inactive: any[] = [];
    
    for (const conv of conversations) {
      const contact = conv.contact;
      const lastMessageAt = conv.lastMessageAt;
      const contactCreatedAt = contact.createdAt;
      
      const contactWithLastMessage = {
        ...contact,
        lastMessageAt,
        conversationId: conv.id,
      };
      
      // New clients: created in the last 7 days
      if (contactCreatedAt && new Date(contactCreatedAt) >= sevenDaysAgo) {
        newClients.push(contactWithLastMessage);
      }
      // Active clients: had messages in the last 30 days (excluding new)
      else if (lastMessageAt && new Date(lastMessageAt) >= thirtyDaysAgo) {
        active.push(contactWithLastMessage);
      }
      // Inactive clients: last message more than 30 days ago
      else {
        inactive.push(contactWithLastMessage);
      }
    }
    
    res.json({ active, new: newClients, inactive });
  });

  // Conversations
  app.get(api.conversations.list.path, authenticateToken, async (req: any, res) => {
    const convs = await storage.getConversations(req.user.id);
    res.json(convs);
  });

  app.get(api.conversations.get.path, authenticateToken, async (req: any, res) => {
    const { id } = req.params;
    const convs = await storage.getConversations(req.user.id);
    const conv = convs.find(c => c.id === Number(id));
    if (!conv) {
      return res.status(404).json({ message: "Conversation not found" });
    }
    res.json(conv);
  });

  app.get(api.conversations.messages.path, authenticateToken, async (req: any, res) => {
    const { id } = req.params;
    const messages = await storage.getMessages(Number(id));
    res.json(messages);
  });

  app.post(api.conversations.sendMessage.path, authenticateToken, async (req: any, res) => {
    const { id } = req.params;
    const { content } = req.body;
    const conversationId = Number(id);
    const userId = req.user.id;

    const msg = await storage.createMessage({
      conversationId,
      sender: "human",
      content,
    });

    const allConvs = await storage.getConversations(userId);
    const currentConv = allConvs.find(c => c.id === conversationId);
    
    if (!currentConv) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    const sock = getSocket(userId);
    if (!sock) {
      console.warn("WhatsApp not connected, message saved but not sent");
    } else {
      try {
        await sock.sendMessage(currentConv.contact.remoteJid, { text: content });
      } catch (error) {
        console.error("Failed to send WhatsApp message:", error);
      }
    }

    const durationMinutes = 30;
    const pauseUntil = new Date(Date.now() + durationMinutes * 60000);
    await storage.updateConversation(conversationId, { aiPaused: true, aiPausedUntil: pauseUntil });

    res.status(201).json(msg);
  });

  // Mark conversation as read
  app.post(api.conversations.markAsRead.path, authenticateToken, async (req: any, res) => {
    const { id } = req.params;
    const conv = await storage.getConversations(req.user.id);
    const found = conv.find(c => c.id === Number(id));
    if (!found) {
      return res.status(404).json({ message: "Conversation not found" });
    }
    await storage.resetUnreadCount(Number(id));
    const updated = await storage.getConversations(req.user.id);
    res.json(updated.find(c => c.id === Number(id)));
  });

  app.post(api.conversations.pauseAi.path, authenticateToken, async (req: any, res) => {
    const { id } = req.params;
    const { durationMinutes = 30 } = req.body;
    const pauseUntil = new Date(Date.now() + durationMinutes * 60000);
    
    const updated = await storage.updateConversation(Number(id), { aiPaused: true, aiPausedUntil: pauseUntil });
    res.json(updated);
  });

  app.post(api.conversations.resumeAi.path, authenticateToken, async (req: any, res) => {
    const { id } = req.params;
    const updated = await storage.updateConversation(Number(id), { aiPaused: false, aiPausedUntil: null });
    res.json(updated);
  });

  // Send file to WhatsApp conversation
  app.post("/api/conversations/:id/send-file", authenticateToken, whatsappUpload.single('file'), async (req: any, res) => {
    try {
      const conversationId = Number(req.params.id);
      const userId = req.user.id;

      if (!req.file) {
        return res.status(400).json({ message: "Nenhum arquivo enviado" });
      }

      // Get conversation to find remoteJid
      const allConvs = await storage.getConversations(userId);
      const currentConv = allConvs.find(c => c.id === conversationId);
      
      if (!currentConv) {
        return res.status(404).json({ message: "Conversa não encontrada" });
      }

      // Send file via WhatsApp
      await sendDocument(
        userId,
        currentConv.contact.remoteJid,
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );

      // Save message in database
      const msg = await storage.createMessage({
        conversationId,
        sender: "human",
        content: `[Arquivo enviado: ${req.file.originalname}]`,
      });

      // Pause AI for 30 minutes when human sends message
      const durationMinutes = 30;
      const pauseUntil = new Date(Date.now() + durationMinutes * 60000);
      await storage.updateConversation(conversationId, { aiPaused: true, aiPausedUntil: pauseUntil });

      res.status(201).json(msg);
    } catch (error: any) {
      console.error("Error sending file:", error);
      res.status(500).json({ message: error.message || "Erro ao enviar arquivo" });
    }
  });

  // AI Documents Routes
  app.get("/api/ai/documents", authenticateToken, async (req: any, res) => {
    const docs = await storage.getAiDocuments(req.user.id);
    res.json(docs);
  });

  app.post("/api/ai/documents", authenticateToken, upload.single('file'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "Nenhum arquivo enviado" });
      }

      let textContent = "";
      const isImage = req.file.mimetype.startsWith('image/');
      
      if (isImage) {
        // Use OpenAI Vision to extract text from image
        if (!process.env.OPENAI_API_KEY) {
          return res.status(400).json({ message: "API do OpenAI não configurada para processar imagens" });
        }
        
        const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
        const base64Image = req.file.buffer.toString('base64');
        const mimeType = req.file.mimetype;
        
        try {
          const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [
              {
                role: "user",
                content: [
                  {
                    type: "text",
                    text: "Extraia todo o texto desta imagem. Se for um cardápio ou menu, liste todos os itens com seus preços e descrições de forma organizada. Retorne apenas o texto extraído, sem comentários adicionais."
                  },
                  {
                    type: "image_url",
                    image_url: {
                      url: `data:${mimeType};base64,${base64Image}`
                    }
                  }
                ]
              }
            ],
            max_tokens: 4000,
          });
          
          textContent = response.choices[0].message.content || "";
        } catch (visionError: any) {
          console.error("OpenAI Vision error:", visionError);
          return res.status(400).json({ message: "Erro ao processar imagem: " + (visionError.message || "Tente novamente") });
        }
      } else {
        // PDF text extraction
        try {
          const pdfExtract = new PDFExtract();
          const pdfData = await pdfExtract.extractBuffer(req.file.buffer);
          textContent = pdfData.pages
            .map(page => page.content.map(item => item.str).join(" "))
            .join("\n")
            .trim();
        } catch (extractError) {
          console.log("PDF text extraction failed:", extractError);
        }

        if (!textContent) {
          return res.status(400).json({ 
            message: "Este PDF parece ser baseado em imagens. Tente enviar uma imagem (JPG/PNG) do cardápio ao invés do PDF." 
          });
        }
      }

      if (!textContent.trim()) {
        return res.status(400).json({ message: "Não foi possível extrair texto do arquivo" });
      }

      const doc = await storage.createAiDocument({
        userId: req.user.id,
        filename: `${Date.now()}_${req.file.originalname}`,
        originalName: req.file.originalname,
        textContent: textContent.substring(0, 50000),
        sizeBytes: req.file.size,
      });

      res.status(201).json(doc);
    } catch (error: any) {
      console.error("Error uploading file:", error);
      res.status(500).json({ message: error.message || "Erro ao processar arquivo" });
    }
  });

  app.delete("/api/ai/documents/:id", authenticateToken, async (req: any, res) => {
    const docId = Number(req.params.id);
    const doc = await storage.getAiDocument(docId);

    if (!doc || doc.userId !== req.user.id) {
      return res.status(404).json({ message: "Documento não encontrado" });
    }

    await storage.deleteAiDocument(docId);
    res.json({ success: true });
  });

  // Mercado Pago Routes
  app.get("/api/mercadopago/plans", async (_req, res) => {
    try {
      const plans = mercadoPagoService.getPlans();
      res.json({ data: plans });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/mercadopago/subscription", authenticateToken, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.id);
      if (!user?.mpSubscriptionId) {
        return res.json({ subscription: null });
      }

      const subscription = await mercadoPagoService.getSubscription(user.mpSubscriptionId);
      res.json({ subscription });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/mercadopago/subscribe", authenticateToken, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.id);
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      const { planId } = req.body;
      if (!planId) {
        return res.status(400).json({ message: "planId é obrigatório" });
      }

      if (planId === 'free') {
        await storage.updateUser(user.id, { plan: 'free', mpSubscriptionId: null, mpSubscriptionStatus: null });
        return res.json({ success: true, message: "Plano alterado para gratuito" });
      }

      const domain = process.env.REPLIT_DOMAINS?.split(',')[0] || req.get('host');
      const backUrl = `https://${domain}/billing`;

      const subscription = await mercadoPagoService.createSubscription({
        planId,
        payerEmail: user.email,
        externalReference: user.id.toString(),
        backUrl,
      });

      const subscriptionId = subscription.id;

      // Only save subscription ID and status as pending
      // Plan will only change when webhook confirms payment is authorized
      await storage.updateUser(user.id, {
        mpSubscriptionId: subscriptionId,
        mpSubscriptionStatus: 'pending',
      });

      res.json({ 
        url: subscription.init_point,
        subscriptionId 
      });
    } catch (error: any) {
      console.error("Mercado Pago subscription error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/mercadopago/cancel", authenticateToken, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.id);
      if (!user?.mpSubscriptionId) {
        return res.status(400).json({ message: "Nenhuma assinatura ativa" });
      }

      await mercadoPagoService.cancelSubscription(user.mpSubscriptionId);
      await storage.updateUser(user.id, { 
        plan: 'free', 
        mpSubscriptionId: null, 
        mpSubscriptionStatus: 'cancelled' 
      });

      res.json({ success: true });
    } catch (error: any) {
      console.error("Mercado Pago cancel error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  // Mercado Pago IPN Webhook - supports both GET (IPN) and POST formats
  const handleMercadoPagoWebhook = async (req: any, res: any) => {
    try {
      let topic: string | undefined;
      let id: string | undefined;

      // Handle GET format (IPN notifications)
      if (req.query.topic && req.query.id) {
        topic = req.query.topic;
        id = req.query.id;
      }
      // Handle POST format
      else if (req.body?.type && req.body?.data?.id) {
        topic = req.body.type;
        id = req.body.data.id;
      }

      console.log("Mercado Pago webhook received:", { topic, id });

      if ((topic === 'subscription_preapproval' || topic === 'preapproval') && id) {
        try {
          const subscription = await mercadoPagoService.getSubscription(id);
          const externalRef = subscription.external_reference;
          const status = subscription.status;
          
          if (externalRef) {
            const userId = parseInt(externalRef);
            const user = await storage.getUser(userId);
            
            if (user) {
              let plan = user.plan;
              
              if (status === 'authorized') {
                const planId = (subscription as any).preapproval_plan_id;
                const monthlyPlanId = process.env.MERCADOPAGO_MONTHLY_PLAN_ID;
                const annualPlanId = process.env.MERCADOPAGO_ANNUAL_PLAN_ID;
                
                if (planId === monthlyPlanId) {
                  plan = 'pro_monthly';
                } else if (planId === annualPlanId) {
                  plan = 'pro_annual';
                }
              } else if (status === 'cancelled' || status === 'paused') {
                plan = 'free';
              }

              await storage.updateUser(userId, {
                plan,
                mpSubscriptionId: id,
                mpSubscriptionStatus: status,
              });
              console.log(`Updated user ${userId} to plan ${plan} with status ${status}`);
            }
          }
        } catch (subError: any) {
          console.error("Error processing subscription:", subError.message);
        }
      }

      res.status(200).json({ received: true });
    } catch (error: any) {
      console.error("Mercado Pago webhook error:", error);
      res.status(200).json({ received: true });
    }
  };

  app.get("/api/mercadopago/webhook", handleMercadoPagoWebhook);
  app.post("/api/mercadopago/webhook", handleMercadoPagoWebhook);

  // Mass Messaging / Disparo em Massa
  const activeMassJobs = new Map<number, { cancelled: boolean }>();

  app.get("/api/mass-campaigns", authenticateToken, async (req: any, res) => {
    const campaigns = await storage.getMassCampaigns(req.user.id);
    res.json(campaigns);
  });

  app.get("/api/mass-campaigns/:id", authenticateToken, async (req: any, res) => {
    const campaign = await storage.getMassCampaign(Number(req.params.id));
    if (!campaign || campaign.userId !== req.user.id) {
      return res.status(404).json({ message: "Campanha não encontrada" });
    }
    res.json(campaign);
  });

  app.post("/api/mass-campaigns", authenticateToken, async (req: any, res) => {
    const { segment, message } = req.body;
    const userId = req.user.id;

    if (!segment || !message) {
      return res.status(400).json({ message: "Segmento e mensagem são obrigatórios" });
    }

    if (!['active', 'new', 'inactive'].includes(segment)) {
      return res.status(400).json({ message: "Segmento inválido" });
    }

    // Check WhatsApp connection
    const sock = getSocket(userId);
    if (!sock) {
      return res.status(400).json({ message: "WhatsApp não está conectado" });
    }

    // Get conversations and segment them
    const conversations = await storage.getConversations(userId);
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    let targetConversations: typeof conversations = [];

    for (const conv of conversations) {
      const contactCreatedAt = conv.contact.createdAt;
      const lastMessageAt = conv.lastMessageAt;

      if (segment === 'new' && contactCreatedAt && new Date(contactCreatedAt) >= sevenDaysAgo) {
        targetConversations.push(conv);
      } else if (segment === 'active' && lastMessageAt && new Date(lastMessageAt) >= thirtyDaysAgo && 
                 !(contactCreatedAt && new Date(contactCreatedAt) >= sevenDaysAgo)) {
        targetConversations.push(conv);
      } else if (segment === 'inactive' && 
                 !(contactCreatedAt && new Date(contactCreatedAt) >= sevenDaysAgo) &&
                 (!lastMessageAt || new Date(lastMessageAt) < thirtyDaysAgo)) {
        targetConversations.push(conv);
      }
    }

    if (targetConversations.length === 0) {
      return res.status(400).json({ message: "Nenhum contato encontrado neste segmento" });
    }

    // Create campaign
    const campaign = await storage.createMassCampaign({
      userId,
      segment,
      message,
      status: 'running',
      totalContacts: targetConversations.length,
    });

    // Start background job
    const jobState = { cancelled: false };
    activeMassJobs.set(campaign.id, jobState);

    (async () => {
      let sentCount = 0;
      let failedCount = 0;

      for (const conv of targetConversations) {
        if (jobState.cancelled) {
          await storage.updateMassCampaign(campaign.id, { status: 'cancelled', sentCount, failedCount });
          activeMassJobs.delete(campaign.id);
          return;
        }

        try {
          const currentSock = getSocket(userId);
          if (!currentSock) {
            failedCount++;
            continue;
          }

          await currentSock.sendMessage(conv.contact.remoteJid, { text: message });
          sentCount++;

          await storage.updateMassCampaign(campaign.id, { sentCount, failedCount });

          // Rate limiting: 3-5 second delay between messages
          await new Promise(resolve => setTimeout(resolve, 3000 + Math.random() * 2000));
        } catch (error) {
          console.error(`Failed to send mass message to ${conv.contact.remoteJid}:`, error);
          failedCount++;
          await storage.updateMassCampaign(campaign.id, { sentCount, failedCount });
        }
      }

      await storage.updateMassCampaign(campaign.id, { status: 'completed', sentCount, failedCount });
      activeMassJobs.delete(campaign.id);
    })();

    res.status(201).json(campaign);
  });

  app.post("/api/mass-campaigns/:id/cancel", authenticateToken, async (req: any, res) => {
    const campaignId = Number(req.params.id);
    const campaign = await storage.getMassCampaign(campaignId);

    if (!campaign || campaign.userId !== req.user.id) {
      return res.status(404).json({ message: "Campanha não encontrada" });
    }

    if (campaign.status !== 'running') {
      return res.status(400).json({ message: "Campanha não está em execução" });
    }

    const jobState = activeMassJobs.get(campaignId);
    if (jobState) {
      jobState.cancelled = true;
    }

    res.json({ success: true });
  });

  // Orders Routes
  app.get("/api/orders", authenticateToken, async (req: any, res) => {
    const orders = await storage.getOrders(req.user.id);
    res.json(orders);
  });

  app.post("/api/orders", authenticateToken, async (req: any, res) => {
    try {
      const schema = z.object({
        contactId: z.number(),
        conversationId: z.number().optional(),
        notes: z.string().optional(),
      });
      const parsed = schema.parse(req.body);
      
      const order = await storage.createOrder({
        userId: req.user.id,
        contactId: parsed.contactId,
        conversationId: parsed.conversationId,
        notes: parsed.notes,
        status: 'new'
      });
      res.status(201).json(order);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Erro ao criar pedido" });
    }
  });

  app.patch("/api/orders/:id", authenticateToken, async (req: any, res) => {
    try {
      const orderId = Number(req.params.id);
      const order = await storage.getOrder(orderId);
      
      if (!order) {
        return res.status(404).json({ message: "Pedido não encontrado" });
      }
      
      const schema = z.object({
        status: z.enum(['new', 'production', 'delivered']).optional(),
        notes: z.string().optional(),
      });
      const parsed = schema.parse(req.body);
      
      const updated = await storage.updateOrder(orderId, parsed);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Erro ao atualizar pedido" });
    }
  });

  app.delete("/api/orders/:id", authenticateToken, async (req: any, res) => {
    try {
      const orderId = Number(req.params.id);
      const order = await storage.getOrder(orderId);
      
      if (!order) {
        return res.status(404).json({ message: "Pedido não encontrado" });
      }
      
      await storage.deleteOrder(orderId);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Erro ao excluir pedido" });
    }
  });

  return httpServer;
}
