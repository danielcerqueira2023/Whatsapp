import * as baileysModule from "@whiskeysockets/baileys";
import * as boomModule from "@hapi/boom";
import * as pinoModule from "pino";
import * as QRCodeModule from "qrcode";
import * as fs from "fs";
import * as path from "path";
import { storage } from "./storage";
import { generateAiResponse } from "./openai";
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

// Keywords that indicate a menu request from customer
const MENU_KEYWORDS = [
  "cardápio", "cardapio", "cardápios", "cardapios",
  "ver menu", "ver cardapio", "ver cardápio",
  "quero o cardápio", "quero o cardapio", "quero o menu",
  "manda o cardápio", "manda o cardapio", "manda o menu",
  "envia o cardápio", "envia o cardapio", "envia o menu",
  "envie o cardápio", "envie o cardapio", "envie o menu",
  "passa o cardápio", "passa o cardapio", "passa o menu",
  "manda cardápio", "manda cardapio",
  "tem cardápio", "tem cardapio", "tem menu"
];

// Keywords that indicate the AI is offering/mentioning the menu in its response
const AI_MENU_OFFER_KEYWORDS = [
  "segue o cardápio", "segue o cardapio", "segue nosso cardápio", "segue nosso cardapio",
  "aqui está o cardápio", "aqui esta o cardapio", "aqui está nosso cardápio",
  "envio o cardápio", "envio o cardapio", "envio nosso cardápio",
  "enviando o cardápio", "enviando o cardapio", "enviando nosso cardápio",
  "vou enviar o cardápio", "vou enviar o cardapio", "vou te enviar o cardápio",
  "mando o cardápio", "mando o cardapio", "te mando o cardápio",
  "gostaria de ver o cardápio", "gostaria de ver o cardapio", "gostaria de ver nosso cardápio",
  "quer ver o cardápio", "quer ver o cardapio", "quer ver nosso cardápio",
  "posso enviar o cardápio", "posso enviar o cardapio", "posso te enviar o cardápio",
  "nosso cardápio", "nosso cardapio", "o cardápio", "o cardapio",
  "confira o cardápio", "confira o cardapio", "confira nosso cardápio",
  "veja o cardápio", "veja o cardapio", "veja nosso cardápio"
];

function isMenuRequest(text: string): boolean {
  const normalized = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return MENU_KEYWORDS.some(keyword => {
    const normalizedKeyword = keyword.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return normalized.includes(normalizedKeyword);
  });
}

function aiResponseMentionsMenu(text: string): boolean {
  const normalized = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return AI_MENU_OFFER_KEYWORDS.some(keyword => {
    const normalizedKeyword = keyword.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return normalized.includes(normalizedKeyword);
  });
}

// Handle ESM/CJS interop for bundled production code
const baileys = (baileysModule as any).default || baileysModule;
const makeWASocket = baileys.default || baileys;
const DisconnectReason = baileys.DisconnectReason || (baileysModule as any).DisconnectReason;
const fetchLatestBaileysVersion = baileys.fetchLatestBaileysVersion || (baileysModule as any).fetchLatestBaileysVersion;
const initAuthCreds = baileys.initAuthCreds || (baileysModule as any).initAuthCreds;
const BufferJSON = baileys.BufferJSON || (baileysModule as any).BufferJSON;
const proto = baileys.proto || (baileysModule as any).proto;
type WASocket = baileysModule.WASocket;
type ConnectionState = baileysModule.ConnectionState;
type AuthenticationCreds = baileysModule.AuthenticationCreds;
type SignalDataTypeMap = baileysModule.SignalDataTypeMap;

const Boom = ((boomModule as any).default || boomModule).Boom || (boomModule as any).Boom;
const pino = (pinoModule as any).default || pinoModule;
const QRCode = (QRCodeModule as any).default || QRCodeModule;

// Map to store active sockets: userId -> socket
const sessions = new Map<number, WASocket>();

// Database-backed auth state for production persistence
async function useDatabaseAuthState(userId: number) {
  const session = await storage.getSession(userId);
  const storedCreds = session?.creds as Record<string, unknown> | null;
  
  // Parse stored credentials or initialize new ones
  let creds: AuthenticationCreds;
  if (storedCreds && storedCreds.creds) {
    try {
      creds = JSON.parse(JSON.stringify(storedCreds.creds), BufferJSON.reviver);
    } catch {
      creds = initAuthCreds();
    }
  } else {
    creds = initAuthCreds();
  }
  
  // Parse stored keys
  const keys: Record<string, Record<string, unknown>> = {};
  if (storedCreds && storedCreds.keys) {
    try {
      const parsedKeys = JSON.parse(JSON.stringify(storedCreds.keys), BufferJSON.reviver);
      Object.assign(keys, parsedKeys);
    } catch {
      // Start fresh
    }
  }

  const saveCreds = async () => {
    const dataToSave = {
      creds: JSON.parse(JSON.stringify(creds, BufferJSON.replacer)),
      keys: JSON.parse(JSON.stringify(keys, BufferJSON.replacer))
    };
    await storage.updateSession(userId, { creds: dataToSave });
    console.log(`[Auth] Saved credentials to database for user ${userId}`);
  };

  return {
    state: {
      creds,
      keys: {
        get: async <T extends keyof SignalDataTypeMap>(type: T, ids: string[]): Promise<{ [id: string]: SignalDataTypeMap[T] }> => {
          const result: { [id: string]: SignalDataTypeMap[T] } = {};
          for (const id of ids) {
            const key = `${type}-${id}`;
            if (keys[type] && keys[type][id]) {
              result[id] = keys[type][id] as SignalDataTypeMap[T];
            }
          }
          return result;
        },
        set: async (data: Partial<{ [T in keyof SignalDataTypeMap]: { [id: string]: SignalDataTypeMap[T] | null } }>) => {
          for (const type in data) {
            if (!keys[type]) {
              keys[type] = {};
            }
            for (const id in data[type as keyof SignalDataTypeMap]) {
              const value = data[type as keyof SignalDataTypeMap]![id];
              if (value === null) {
                delete keys[type][id];
              } else {
                keys[type][id] = value as unknown;
              }
            }
          }
          await saveCreds();
        }
      }
    },
    saveCreds
  };
}

export async function setupWhatsApp(userId: number) {
  console.log(`[Baileys] Setting up WhatsApp for user ${userId}`);
  
  const { state, saveCreds } = await useDatabaseAuthState(userId);
  console.log(`[Baileys] Auth state loaded for user ${userId}`);
  
  const { version, isLatest } = await fetchLatestBaileysVersion();
  console.log(`[Baileys] Fetched version ${version.join(".")}, isLatest: ${isLatest}`);

  const sock = makeWASocket({
    version,
    logger: pino({ level: "warn" }) as any,
    printQRInTerminal: true,
    auth: state,
    browser: ["Ubuntu", "Chrome", "20.0.04"],
    syncFullHistory: false,
    markOnlineOnConnect: true,
    generateHighQualityLinkPreview: false,
  });

  sessions.set(userId, sock);

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update: ConnectionState) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      try {
        const qrDataUrl = await QRCode.toDataURL(qr, { width: 256 });
        await storage.updateSession(userId, { status: "qr_ready", qrCode: qrDataUrl });
        console.log(`[Baileys] QR Code generated for user ${userId}`);
      } catch (err) {
        console.error("[Baileys] QR generation error:", err);
      }
    }

    if (connection === "close") {
      const shouldReconnect =
        (lastDisconnect?.error as Boom)?.output?.statusCode !==
        DisconnectReason.loggedOut;
      
      console.log(`Connection closed due to ${lastDisconnect?.error}, reconnecting: ${shouldReconnect}`);
      
      await storage.updateSession(userId, { status: "disconnected", qrCode: null });

      if (shouldReconnect) {
        setupWhatsApp(userId);
      } else {
        // Logged out - clear credentials from database
        await storage.updateSession(userId, { creds: null, status: "disconnected", qrCode: null });
      }
    } else if (connection === "open") {
      console.log("Opened connection");
      await storage.updateSession(userId, { status: "connected", qrCode: null });
    }
  });

  // Listen for contacts updates to get real phone numbers for LID contacts
  sock.ev.on("contacts.upsert", async (contacts: any[]) => {
    console.log(`[Baileys] contacts.upsert received: ${JSON.stringify(contacts)}`);
    for (const contact of contacts) {
      // Check if we have a mapping from LID to real phone
      const jid = contact.id;
      if (!jid) continue;
      
      // Try to find the real phone number in the contact data
      // Baileys may provide 'notify' (push name), 'verifiedName', or phone in different fields
      let realPhone: string | null = null;
      
      // Check if there's a linked phone number
      if ((contact as any).lid && (contact as any).phone) {
        realPhone = (contact as any).phone;
      } else if (jid.endsWith("@s.whatsapp.net")) {
        realPhone = jid.split("@")[0];
      }
      
      if (realPhone) {
        // Update any existing contact with this JID
        const existingContact = await storage.getContactByJid(userId, jid);
        if (existingContact && existingContact.phone !== realPhone) {
          console.log(`[Baileys] Updating contact ${jid} with real phone: ${realPhone}`);
          await storage.updateContactPhone(existingContact.id, realPhone);
        }
      }
    }
  });

  sock.ev.on("messages.upsert", async (upsert) => {
    if (upsert.type === "notify") {
      for (const msg of upsert.messages) {
        if (!msg.key.remoteJid || msg.key.fromMe) continue;
        if (msg.key.remoteJid === "status@broadcast") continue;

        const remoteJid = msg.key.remoteJid;
        const text = msg.message?.conversation || msg.message?.extendedTextMessage?.text;

        if (!text) continue;

        console.log(`Received message from ${remoteJid}: ${text}`);
        console.log(`[Baileys] Full message key:`, JSON.stringify(msg.key));
        console.log(`[Baileys] Push name: ${msg.pushName}, participant: ${msg.key.participant}`);

        // Extract real phone number from remoteJidAlt for LID contacts
        const msgKey = msg.key as any;
        let realPhone: string;
        if (msgKey.remoteJidAlt && msgKey.remoteJidAlt.endsWith("@s.whatsapp.net")) {
          realPhone = msgKey.remoteJidAlt.split("@")[0];
          console.log(`[Baileys] Real phone from remoteJidAlt: ${realPhone}`);
        } else {
          realPhone = remoteJid.split("@")[0];
        }

        // 1. Find or create Contact
        let contact = await storage.getContactByJid(userId, remoteJid);
        if (!contact) {
          // Try to fetch profile picture
          let profilePhoto: string | null = null;
          try {
            profilePhoto = await sock.profilePictureUrl(remoteJid, "image");
          } catch {
            // No profile picture available
          }
          
          contact = await storage.createContact({
            userId,
            remoteJid,
            name: msg.pushName || realPhone,
            phone: realPhone,
            profilePhoto,
          });
        } else {
          // Update phone if we have a better one from remoteJidAlt
          if (contact.phone !== realPhone && msgKey.remoteJidAlt) {
            console.log(`[Baileys] Updating contact phone from ${contact.phone} to ${realPhone}`);
            await storage.updateContactPhone(contact.id, realPhone);
            contact = { ...contact, phone: realPhone };
          }
          // Update profile photo if not set
          if (!contact.profilePhoto) {
            try {
              const profilePhoto = await sock.profilePictureUrl(remoteJid, "image");
              if (profilePhoto) {
                await storage.updateContactProfilePhoto(contact.id, profilePhoto);
                contact = { ...contact, profilePhoto };
              }
            } catch {
              // No profile picture available
            }
          }
        }

        // 2. Find or create Conversation
        let conversation = await storage.getConversation(contact.id);
        if (!conversation) {
          conversation = await storage.createConversation({
            contactId: contact.id,
            aiPaused: false,
          });
        }

        // 3. Save Message
        await storage.createMessage({
          conversationId: conversation.id,
          sender: "client",
          content: text,
        });

        // 4. Increment unread count
        await storage.incrementUnreadCount(conversation.id);

        // 5. AI Logic
        // Check pause status
        if (conversation.aiPaused) {
           if (conversation.aiPausedUntil && new Date() > conversation.aiPausedUntil) {
             // Unpause
             await storage.updateConversation(conversation.id, { aiPaused: false, aiPausedUntil: null });
             // Fall through to AI
           } else {
             console.log("AI is paused for this conversation");
             continue; 
           }
        }

        // Generate Response
        const user = await storage.getUser(userId);
        console.log(`[AI] User found: ${!!user}, OPENAI_API_KEY set: ${!!process.env.OPENAI_API_KEY}`);
        
        // Check auto-response hours (off-hours message)
        if (user?.autoResponseEnabled && user.autoResponseMessage && user.autoResponseStartTime && user.autoResponseEndTime) {
          const now = new Date();
          const brazilOffset = -3 * 60; // Brazil is UTC-3
          const localTime = new Date(now.getTime() + (now.getTimezoneOffset() + brazilOffset) * 60000);
          const currentMinutes = localTime.getHours() * 60 + localTime.getMinutes();
          
          const [startH, startM] = user.autoResponseStartTime.split(":").map(Number);
          const [endH, endM] = user.autoResponseEndTime.split(":").map(Number);
          const startMinutes = startH * 60 + startM;
          const endMinutes = endH * 60 + endM;
          
          // Check if current time is within off-hours (startTime to endTime)
          let isOffHours = false;
          if (startMinutes <= endMinutes) {
            // Normal range: e.g., 01:00 to 18:30
            isOffHours = currentMinutes >= startMinutes && currentMinutes < endMinutes;
          } else {
            // Overnight range: e.g., 22:00 to 08:00
            isOffHours = currentMinutes >= startMinutes || currentMinutes < endMinutes;
          }
          
          if (isOffHours) {
            console.log(`[Auto-Response] Off-hours detected (${user.autoResponseStartTime} - ${user.autoResponseEndTime}), sending auto-response`);
            await sock.sendMessage(remoteJid, { text: user.autoResponseMessage });
            await storage.createMessage({
              conversationId: conversation.id,
              sender: "ai",
              content: user.autoResponseMessage,
            });
            continue;
          }
        }
        
        if (user && process.env.OPENAI_API_KEY) {
          const prompt = user.aiPrompt || "You are a helpful assistant.";
          const bio = user.aiBio ? `\n\nAdditional Instructions:\n${user.aiBio}` : "";
          const systemPrompt = `${prompt}${bio}`;
          console.log(`[AI] Prompt length: ${prompt.length}, Bio length: ${bio.length}`);

          // Fetch history
          const history = await storage.getMessages(conversation.id);
          // Limit history to last 10 messages for context window
          const recentHistory = history.slice(-10).map(m => ({
            role: m.sender === "client" ? "user" : "assistant",
            content: m.content
          })) as { role: "user" | "assistant"; content: string }[];

          const contextHistory = recentHistory.slice(0, -1);
          console.log(`[AI] Generating response with ${contextHistory.length} history messages`);

          // Pre-download menu file in parallel with AI response generation for faster sending
          const hasMenuFileName = !!user.menuFileName;
          const hasMenuObjectKey = !!user.menuObjectKey;
          const hasMenuFilePath = !!user.menuFilePath;
          const hasMenu = (hasMenuObjectKey || hasMenuFilePath) && hasMenuFileName;
          
          let menuBufferPromise: Promise<Buffer | null> | null = null;
          if (hasMenu) {
            menuBufferPromise = (async () => {
              try {
                if (user.menuObjectKey) {
                  const objectStorageService = new ObjectStorageService();
                  const privateDir = objectStorageService.getPrivateObjectDir();
                  const { bucketName, objectName } = parseObjectPath(`${privateDir}/${user.menuObjectKey}`);
                  const bucket = objectStorageClient.bucket(bucketName);
                  const [contents] = await bucket.file(objectName).download();
                  console.log(`[Menu] Pre-downloaded from object storage: ${user.menuObjectKey}`);
                  return contents;
                } else if (user.menuFilePath) {
                  const menuPath = path.resolve(user.menuFilePath);
                  if (fs.existsSync(menuPath)) {
                    const buffer = fs.readFileSync(menuPath);
                    console.log(`[Menu] Pre-loaded from filesystem: ${menuPath}`);
                    return buffer;
                  }
                }
              } catch (err) {
                console.error(`[Menu] Pre-download error:`, err);
              }
              return null;
            })();
          }

          try {
            const aiResponse = await generateAiResponse(systemPrompt, text, contextHistory, userId);
            console.log(`[AI] Response generated: ${aiResponse.substring(0, 100)}...`);

            // Send to WhatsApp (parallelize storage and message sending)
            const sendPromise = sock.sendMessage(remoteJid, { text: aiResponse });
            const storagePromise = storage.createMessage({
              conversationId: conversation.id,
              sender: "ai",
              content: aiResponse,
            });

            await sendPromise;
            console.log(`[AI] Message sent to WhatsApp`);
            await storagePromise;

            // Check if menu should be sent - either customer asked or AI mentioned/offered it
            const customerAskedForMenu = isMenuRequest(text);
            const aiMentionedMenu = aiResponseMentionsMenu(aiResponse);
            const shouldSendMenu = customerAskedForMenu || aiMentionedMenu;
            
            console.log(`[Menu] Check - customerAsked: ${customerAskedForMenu}, aiMentioned: ${aiMentionedMenu}, shouldSend: ${shouldSendMenu}, hasMenu: ${hasMenu}`);
            
            if (shouldSendMenu && hasMenu && menuBufferPromise) {
              const fileBuffer = await menuBufferPromise;
              if (fileBuffer) {
                const mimeType = user.menuMimeType || "application/pdf";
                await sock.sendMessage(remoteJid, {
                  document: fileBuffer,
                  mimetype: mimeType,
                  fileName: user.menuFileName,
                });
                console.log(`[Menu] Menu file sent successfully: ${user.menuFileName}`);
              } else {
                console.error(`[Menu] Menu file not found`);
              }
            }

            // Check if AI confirmed an order - create order in the system
            const orderConfirmationPatterns = [
              /seu pedido foi confirmado/i,
              /pedido confirmado com sucesso/i,
              /confirmamos seu pedido/i,
              /pedido realizado com sucesso/i,
              /\*pedido n\./i,
              /pedido n\./i,
            ];
            const isOrderConfirmation = orderConfirmationPatterns.some(pattern => pattern.test(aiResponse));
            
            if (isOrderConfirmation && contact && conversation) {
              try {
                const newOrder = await storage.createOrder({
                  userId,
                  contactId: contact.id,
                  conversationId: conversation.id,
                  status: 'new',
                  notes: aiResponse.substring(0, 2000),
                });
                console.log(`[Order] New order created for contact ${contact.id} with number ${newOrder.orderNumber}`);
                
                if (newOrder.orderNumber) {
                  const orderNumberMessage = `Seu numero do pedido e: ${newOrder.orderNumber}`;
                  await sock.sendMessage(remoteJid, { text: orderNumberMessage });
                  await storage.createMessage({
                    conversationId: conversation.id,
                    sender: "ai",
                    content: orderNumberMessage,
                  });
                  console.log(`[Order] Order number message sent: ${newOrder.orderNumber}`);
                }
              } catch (orderErr) {
                console.error(`[Order] Failed to create order:`, orderErr);
              }
            }
          } catch (error) {
            console.error(`[AI] Error generating response:`, error);
          }
        } else {
          console.log(`[AI] Skipping AI response - missing user or API key`);
        }
      }
    }
  });

  return sock;
}

export async function disconnectWhatsApp(userId: number) {
  const sock = sessions.get(userId);
  if (sock) {
    sock.end(undefined);
    sessions.delete(userId);
  }
  
  // Clear credentials to force new QR code on next connection
  await storage.updateSession(userId, { status: "disconnected", qrCode: null, creds: null });
  console.log(`[Baileys] Disconnected user ${userId}, credentials cleared for new QR code`);
}

export async function clearSession(userId: number) {
  // First disconnect if connected
  const sock = sessions.get(userId);
  if (sock) {
    sock.end(undefined);
    sessions.delete(userId);
  }
  
  // Reset session in DB and clear credentials
  await storage.updateSession(userId, { status: "disconnected", qrCode: null, creds: null });
}

export function getSocket(userId: number) {
  return sessions.get(userId);
}

export async function refreshContactProfilePhotos(userId: number): Promise<number> {
  const sock = sessions.get(userId);
  if (!sock) {
    throw new Error("WhatsApp not connected");
  }

  const contacts = await storage.getContactsByUserId(userId);
  let updated = 0;

  for (const contact of contacts) {
    try {
      const profilePhoto = await sock.profilePictureUrl(contact.remoteJid, "image");
      if (profilePhoto && profilePhoto !== contact.profilePhoto) {
        await storage.updateContactProfilePhoto(contact.id, profilePhoto);
        updated++;
        console.log(`[Profile] Updated photo for contact ${contact.name || contact.phone}`);
      }
    } catch {
      // No profile picture available for this contact
    }
  }

  return updated;
}

export async function sendDocument(userId: number, remoteJid: string, fileBuffer: Buffer, fileName: string, mimeType: string): Promise<boolean> {
  const sock = sessions.get(userId);
  if (!sock) {
    throw new Error("WhatsApp não conectado");
  }

  try {
    await sock.sendMessage(remoteJid, {
      document: fileBuffer,
      mimetype: mimeType,
      fileName: fileName,
    });
    console.log(`[Baileys] Document sent to ${remoteJid}: ${fileName}`);
    return true;
  } catch (error) {
    console.error(`[Baileys] Error sending document:`, error);
    throw error;
  }
}
