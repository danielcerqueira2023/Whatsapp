import { db } from "./db";
import {
  users, whatsappSessions, contacts, conversations, messages, aiDocuments, massCampaigns, orders,
  type User, type InsertUser, type WhatsAppSession, type Contact, type Conversation, type Message, type InsertMessage, type AiDocument, type InsertAiDocument, type MassCampaign, type InsertMassCampaign, type Order, type InsertOrder
} from "@shared/schema";
import { eq, and, desc, sql } from "drizzle-orm";

export interface IStorage {
  // User
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, updates: Partial<User>): Promise<User>;

  // WhatsApp Session
  getSession(userId: number): Promise<WhatsAppSession | undefined>;
  getAllSessions(): Promise<WhatsAppSession[]>;
  createSession(userId: number): Promise<WhatsAppSession>;
  updateSession(userId: number, updates: Partial<WhatsAppSession>): Promise<WhatsAppSession>;

  // Contact
  getContactByJid(userId: number, remoteJid: string): Promise<Contact | undefined>;
  getContactsByUserId(userId: number): Promise<Contact[]>;
  createContact(contact: typeof contacts.$inferInsert): Promise<Contact>;
  updateContactProfilePhoto(contactId: number, profilePhoto: string): Promise<void>;
  updateContactPhone(contactId: number, phone: string): Promise<void>;

  // Conversation
  getConversation(contactId: number): Promise<Conversation | undefined>;
  getConversationById(id: number): Promise<Conversation | undefined>;
  createConversation(conversation: typeof conversations.$inferInsert): Promise<Conversation>;
  updateConversation(id: number, updates: Partial<Conversation>): Promise<Conversation>;
  getConversations(userId: number): Promise<(Conversation & { contact: Contact, lastMessage: Message | null })[]>;

  // Message
  getMessages(conversationId: number): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;

  // Unread
  incrementUnreadCount(conversationId: number): Promise<void>;
  resetUnreadCount(conversationId: number): Promise<void>;

  // AI Documents
  getAiDocuments(userId: number): Promise<AiDocument[]>;
  getAiDocument(id: number): Promise<AiDocument | undefined>;
  createAiDocument(doc: InsertAiDocument): Promise<AiDocument>;
  deleteAiDocument(id: number): Promise<void>;

  // Mass Campaigns
  getMassCampaigns(userId: number): Promise<MassCampaign[]>;
  getMassCampaign(id: number): Promise<MassCampaign | undefined>;
  createMassCampaign(campaign: InsertMassCampaign): Promise<MassCampaign>;
  updateMassCampaign(id: number, updates: Partial<MassCampaign>): Promise<MassCampaign>;

  // Orders
  getOrders(userId: number): Promise<(Order & { contact: Contact })[]>;
  getOrder(id: number): Promise<Order | undefined>;
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrder(id: number, updates: Partial<Order>): Promise<Order>;
  deleteOrder(id: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(user: InsertUser): Promise<User> {
    const [newUser] = await db.insert(users).values(user).returning();
    return newUser;
  }

  async updateUser(id: number, updates: Partial<User>): Promise<User> {
    const [updated] = await db.update(users).set(updates).where(eq(users.id, id)).returning();
    return updated;
  }

  async getSession(userId: number): Promise<WhatsAppSession | undefined> {
    const [session] = await db.select().from(whatsappSessions).where(eq(whatsappSessions.userId, userId));
    return session;
  }

  async getAllSessions(): Promise<WhatsAppSession[]> {
    return db.select().from(whatsappSessions);
  }

  async createSession(userId: number): Promise<WhatsAppSession> {
    const [session] = await db.insert(whatsappSessions).values({ userId, creds: {} }).returning();
    return session;
  }

  async updateSession(userId: number, updates: Partial<WhatsAppSession>): Promise<WhatsAppSession> {
    const [updated] = await db.update(whatsappSessions).set(updates).where(eq(whatsappSessions.userId, userId)).returning();
    return updated;
  }

  async getContactByJid(userId: number, remoteJid: string): Promise<Contact | undefined> {
    const [contact] = await db.select().from(contacts).where(and(eq(contacts.userId, userId), eq(contacts.remoteJid, remoteJid)));
    return contact;
  }

  async getContactsByUserId(userId: number): Promise<Contact[]> {
    return db.select().from(contacts).where(eq(contacts.userId, userId));
  }

  async createContact(contact: typeof contacts.$inferInsert): Promise<Contact> {
    const [newContact] = await db.insert(contacts).values(contact).returning();
    return newContact;
  }

  async updateContactProfilePhoto(contactId: number, profilePhoto: string): Promise<void> {
    await db.update(contacts).set({ profilePhoto }).where(eq(contacts.id, contactId));
  }

  async updateContactPhone(contactId: number, phone: string): Promise<void> {
    await db.update(contacts).set({ phone }).where(eq(contacts.id, contactId));
  }

  async getConversation(contactId: number): Promise<Conversation | undefined> {
    const [conversation] = await db.select().from(conversations).where(eq(conversations.contactId, contactId));
    return conversation;
  }

  async getConversationById(id: number): Promise<Conversation | undefined> {
    const [conversation] = await db.select().from(conversations).where(eq(conversations.id, id));
    return conversation;
  }

  async createConversation(conversation: typeof conversations.$inferInsert): Promise<Conversation> {
    const [newConv] = await db.insert(conversations).values(conversation).returning();
    return newConv;
  }

  async updateConversation(id: number, updates: Partial<Conversation>): Promise<Conversation> {
    const [updated] = await db.update(conversations).set(updates).where(eq(conversations.id, id)).returning();
    return updated;
  }

  async getConversations(userId: number): Promise<(Conversation & { contact: Contact, lastMessage: Message | null })[]> {
    // This is a bit complex in standard SQL, iterating for MVP or using a raw query would be better.
    // Drizzle relations help.
    const userContacts = await db.select().from(contacts).where(eq(contacts.userId, userId));
    const results: (Conversation & { contact: Contact, lastMessage: Message | null })[] = [];

    for (const contact of userContacts) {
      const [conv] = await db.select().from(conversations).where(eq(conversations.contactId, contact.id));
      if (conv) {
        const [lastMsg] = await db.select().from(messages)
          .where(eq(messages.conversationId, conv.id))
          .orderBy(desc(messages.createdAt))
          .limit(1);
        
        results.push({
          ...conv,
          contact,
          lastMessage: lastMsg || null
        });
      }
    }
    
    // Sort by last message
    return results.sort((a, b) => {
      const dateA = a.lastMessage?.createdAt || a.lastMessageAt || new Date(0);
      const dateB = b.lastMessage?.createdAt || b.lastMessageAt || new Date(0);
      return dateB.getTime() - dateA.getTime();
    });
  }

  async getMessages(conversationId: number): Promise<Message[]> {
    return await db.select().from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.createdAt);
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [msg] = await db.insert(messages).values(message).returning();
    await db.update(conversations)
      .set({ lastMessageAt: new Date() })
      .where(eq(conversations.id, message.conversationId));
    return msg;
  }

  async incrementUnreadCount(conversationId: number): Promise<void> {
    await db.update(conversations)
      .set({ unreadCount: sql`COALESCE(${conversations.unreadCount}, 0) + 1` })
      .where(eq(conversations.id, conversationId));
  }

  async resetUnreadCount(conversationId: number): Promise<void> {
    await db.update(conversations)
      .set({ unreadCount: 0 })
      .where(eq(conversations.id, conversationId));
  }

  async getAiDocuments(userId: number): Promise<AiDocument[]> {
    return db.select().from(aiDocuments).where(eq(aiDocuments.userId, userId)).orderBy(desc(aiDocuments.createdAt));
  }

  async getAiDocument(id: number): Promise<AiDocument | undefined> {
    const [doc] = await db.select().from(aiDocuments).where(eq(aiDocuments.id, id));
    return doc;
  }

  async createAiDocument(doc: InsertAiDocument): Promise<AiDocument> {
    const [newDoc] = await db.insert(aiDocuments).values(doc).returning();
    return newDoc;
  }

  async deleteAiDocument(id: number): Promise<void> {
    await db.delete(aiDocuments).where(eq(aiDocuments.id, id));
  }

  async getMassCampaigns(userId: number): Promise<MassCampaign[]> {
    return db.select().from(massCampaigns).where(eq(massCampaigns.userId, userId)).orderBy(desc(massCampaigns.createdAt));
  }

  async getMassCampaign(id: number): Promise<MassCampaign | undefined> {
    const [campaign] = await db.select().from(massCampaigns).where(eq(massCampaigns.id, id));
    return campaign;
  }

  async createMassCampaign(campaign: InsertMassCampaign): Promise<MassCampaign> {
    const [newCampaign] = await db.insert(massCampaigns).values(campaign).returning();
    return newCampaign;
  }

  async updateMassCampaign(id: number, updates: Partial<MassCampaign>): Promise<MassCampaign> {
    const [updated] = await db.update(massCampaigns).set(updates).where(eq(massCampaigns.id, id)).returning();
    return updated;
  }

  async getOrders(userId: number): Promise<(Order & { contact: Contact })[]> {
    const userOrders = await db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt));
    const result: (Order & { contact: Contact })[] = [];
    
    for (const order of userOrders) {
      const [contact] = await db.select().from(contacts).where(eq(contacts.id, order.contactId));
      if (contact) {
        result.push({ ...order, contact });
      }
    }
    
    return result;
  }

  async getOrder(id: number): Promise<Order | undefined> {
    const [order] = await db.select().from(orders).where(eq(orders.id, id));
    return order;
  }

  async getNextOrderNumber(userId: number): Promise<string> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const todayOrders = await db.select()
      .from(orders)
      .where(and(
        eq(orders.userId, userId),
        sql`${orders.createdAt} >= ${today.toISOString()}`,
        sql`${orders.createdAt} < ${tomorrow.toISOString()}`
      ));
    
    const nextNumber = todayOrders.length + 1;
    return nextNumber.toString().padStart(3, '0');
  }

  async createOrder(order: InsertOrder): Promise<Order> {
    const orderNumber = await this.getNextOrderNumber(order.userId);
    const [newOrder] = await db.insert(orders).values({ ...order, orderNumber }).returning();
    return newOrder;
  }

  async updateOrder(id: number, updates: Partial<Order>): Promise<Order> {
    const [updated] = await db.update(orders).set(updates).where(eq(orders.id, id)).returning();
    return updated;
  }

  async deleteOrder(id: number): Promise<void> {
    await db.delete(orders).where(eq(orders.id, id));
  }
}

export const storage = new DatabaseStorage();
