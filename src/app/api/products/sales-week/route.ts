import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser, unauthorizedResponse } from '@/lib/auth';

// Units sold per product in the last 7 days, for the POS cards.
export async function GET(req: NextRequest) {
  try {
    const user = getAuthUser(req);
    if (!user) return unauthorizedResponse();

    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const rows = await prisma.orderItem.groupBy({
      by: ['productId'],
      where: { order: { storeId: user.storeId, status: 'COMPLETED', createdAt: { gte: since } } },
      _sum: { quantity: true },
    });

    const data: Record<string, number> = {};
    for (const r of rows) data[r.productId] = Number(r._sum.quantity || 0);
    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message || 'Failed to load sales' }, { status: 500 });
  }
}
