import { MercadoPagoConfig, PreApprovalPlan, PreApproval, Preference, Payment } from 'mercadopago';

const getAccessToken = () => {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) {
    throw new Error('MERCADOPAGO_ACCESS_TOKEN not configured');
  }
  return token;
};

const getClient = () => {
  return new MercadoPagoConfig({ accessToken: getAccessToken() });
};

export interface SubscriptionPlan {
  id: string;
  name: string;
  reason: string;
  amount: number;
  currency: string;
  frequency: number;
  frequencyType: 'months' | 'days';
}

export class MercadoPagoService {
  async createSubscriptionPlan(data: {
    reason: string;
    amount: number;
    frequency: number;
    frequencyType: 'months' | 'days';
    backUrl: string;
  }) {
    const client = getClient();
    const preApprovalPlan = new PreApprovalPlan(client);
    
    const plan = await preApprovalPlan.create({
      body: {
        reason: data.reason,
        auto_recurring: {
          frequency: data.frequency,
          frequency_type: data.frequencyType,
          transaction_amount: data.amount,
          currency_id: 'BRL',
        },
        back_url: data.backUrl,
      },
    });
    
    return plan;
  }

  async createSubscription(data: {
    planId: string;
    payerEmail: string;
    externalReference: string;
    backUrl: string;
  }) {
    const client = getClient();
    const preApproval = new PreApproval(client);
    
    // Get plan details to determine pricing
    const plans = this.getPlans();
    const plan = plans.find(p => p.id === data.planId);
    
    if (!plan) {
      throw new Error('Plan not found');
    }
    
    // Create subscription with auto_recurring (Checkout Pro style)
    const subscription = await preApproval.create({
      body: {
        reason: plan.reason,
        external_reference: data.externalReference,
        payer_email: data.payerEmail,
        auto_recurring: {
          frequency: plan.frequency,
          frequency_type: plan.frequencyType,
          transaction_amount: plan.amount,
          currency_id: 'BRL',
        },
        back_url: data.backUrl,
        status: 'pending',
      },
    });
    
    return subscription;
  }

  async getSubscription(subscriptionId: string) {
    const client = getClient();
    const preApproval = new PreApproval(client);
    
    return await preApproval.get({ id: subscriptionId });
  }

  async cancelSubscription(subscriptionId: string) {
    const client = getClient();
    const preApproval = new PreApproval(client);
    
    return await preApproval.update({
      id: subscriptionId,
      body: { status: 'cancelled' },
    });
  }

  async searchSubscriptions(payerEmail: string) {
    const client = getClient();
    const preApproval = new PreApproval(client);
    
    return await preApproval.search({
      options: {
        payer_email: payerEmail,
      },
    });
  }

  getPlans(): SubscriptionPlan[] {
    const monthlyPlanId = process.env.MERCADOPAGO_MONTHLY_PLAN_ID;
    const annualPlanId = process.env.MERCADOPAGO_ANNUAL_PLAN_ID;

    const plans: SubscriptionPlan[] = [
      {
        id: 'free',
        name: 'Free',
        reason: 'Plano Gratuito',
        amount: 0,
        currency: 'BRL',
        frequency: 1,
        frequencyType: 'months',
      },
    ];

    if (monthlyPlanId) {
      plans.push({
        id: monthlyPlanId,
        name: 'Pro Mensal',
        reason: 'BootNew Atendimento - Mensal',
        amount: 97,
        currency: 'BRL',
        frequency: 1,
        frequencyType: 'months',
      });
    }

    if (annualPlanId) {
      plans.push({
        id: annualPlanId,
        name: 'Pro Anual',
        reason: 'BootNew Atendimento - Anual',
        amount: 770,
        currency: 'BRL',
        frequency: 12,
        frequencyType: 'months',
      });
    }

    return plans;
  }

  async createPixPayment(data: {
    planType: 'pro_monthly' | 'pro_annual';
    payerEmail: string;
    externalReference: string;
    backUrl: string;
    notificationUrl?: string;
  }) {
    const client = getClient();
    const preference = new Preference(client);
    
    const plans = this.getPlans();
    const plan = plans.find(p => 
      (data.planType === 'pro_monthly' && p.name === 'Pro Mensal') ||
      (data.planType === 'pro_annual' && p.name === 'Pro Anual')
    );
    
    if (!plan || plan.amount === 0) {
      throw new Error('Plan not found');
    }

    const result = await preference.create({
      body: {
        items: [
          {
            id: data.planType,
            title: plan.reason,
            quantity: 1,
            unit_price: plan.amount,
            currency_id: 'BRL',
          },
        ],
        payment_methods: {
          excluded_payment_types: [
            { id: 'credit_card' },
            { id: 'debit_card' },
            { id: 'ticket' },
          ],
          default_payment_method_id: 'pix',
        },
        payer: {
          email: data.payerEmail,
        },
        external_reference: data.externalReference,
        back_urls: {
          success: data.backUrl,
          failure: data.backUrl,
          pending: data.backUrl,
        },
        auto_return: 'approved',
        notification_url: data.notificationUrl,
        statement_descriptor: 'BOOTNEW',
      },
    });

    return result;
  }

  async getPayment(paymentId: string) {
    const client = getClient();
    const payment = new Payment(client);
    
    return await payment.get({ id: paymentId });
  }
}

export const mercadoPagoService = new MercadoPagoService();
