import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, unauthorizedResponse } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const user = getAuthUser(req);
    if (!user) return unauthorizedResponse();

    const { searchParams } = new URL(req.url);
    const mobile = searchParams.get('mobile') || searchParams.get('q');

    const customers = await prisma.customer.findMany({
      where: {
        storeId: user.storeId,
        ...(mobile
          ? {
              OR: [
                { mobile: { contains: mobile.trim() } },
                { name: { contains: mobile.trim(), mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      include: {
        creditTransactions: {
          select: { type: true, amount: true },
        },
        orders: {
          select: { createdAt: true, totalAmount: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        _count: { select: { orders: true } },
      },
      take: 25,
      orderBy: { updatedAt: 'desc' },
    });

    const enriched = customers.map((c) => {
      let bal = 0;
      c.creditTransactions?.forEach((t) => {
        if (t.type === 'GIVE_CREDIT') bal += Number(t.amount);
        else if (t.type === 'PAYMENT_RECEIVED') bal -= Number(t.amount);
      });
      return {
        id: c.id,
        name: c.name,
        mobile: c.mobile,
        creditLimit: Number(c.creditLimit),
        creditBalance: Math.round(bal * 100) / 100,
        visits: c._count?.orders ?? 0,
        lastVisit: c.orders?.[0]?.createdAt ?? null,
        lastBill: c.orders?.[0] ? Number(c.orders[0].totalAmount) : null,
        storeId: c.storeId,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      };
    });

    return NextResponse.json({ success: true, data: enriched });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to fetch customers' },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = getAuthUser(req);
    if (!user) return unauthorizedResponse();

    const body = await req.json();
    const { name, mobile, creditLimit } = body;
    const limit = creditLimit !== undefined && !isNaN(Number(creditLimit)) && Number(creditLimit) >= 0 ? Number(creditLimit) : undefined;

    if (!mobile || !name) {
      return NextResponse.json(
        { success: false, message: 'Name and mobile number are required' },
        { status: 400 },
      );
    }

    const customer = await prisma.customer.upsert({
      where: {
        mobile_storeId: {
          mobile: mobile.trim(),
          storeId: user.storeId,
        },
      },
      update: { name: name.trim(), ...(limit !== undefined && { creditLimit: limit }) },
      create: {
        name: name.trim(),
        mobile: mobile.trim(),
        storeId: user.storeId,
        ...(limit !== undefined && { creditLimit: limit }),
      },
    });

    return NextResponse.json({ success: true, data: customer }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to save customer' },
      { status: 500 },
    );
  }
}
