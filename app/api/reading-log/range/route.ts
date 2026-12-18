import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { ReadingLog } from '@/models/ReadingLog';
import { Types } from 'mongoose';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    if (!from || !to || !DATE_REGEX.test(from) || !DATE_REGEX.test(to)) {
      return NextResponse.json(
        { error: 'Valid from and to dates (YYYY-MM-DD) are required' },
        { status: 400 }
      );
    }

    if (from > to) {
      return NextResponse.json(
        { error: 'Start date must be on or before end date' },
        { status: 400 }
      );
    }

    await connectDB();

    const userId = new Types.ObjectId(session.user.id);
    const matchQuery = {
      userId,
      date: { $gte: from, $lte: to },
      'entries.0': { $exists: true },
    };

    const [breakdown, statsResult, logs] = await Promise.all([
      ReadingLog.aggregate([
        { $match: matchQuery },
        { $unwind: '$entries' },
        {
          $group: {
            _id: { type: '$entries.type', name: '$entries.name' },
            totalCount: { $sum: '$entries.count' },
            nameArabic: { $first: '$entries.nameArabic' },
          },
        },
        { $sort: { totalCount: -1 } },
      ]),
      ReadingLog.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: null,
            daysLogged: { $sum: 1 },
            totalEntries: { $sum: { $size: '$entries' } },
            completeDays: { $sum: { $cond: ['$isDayComplete', 1, 0] } },
          },
        },
      ]),
      ReadingLog.find(matchQuery)
        .select('date hijriDay hijriMonthName hijriYear isDayComplete entries')
        .sort({ date: 1 })
        .lean(),
    ]);

    const stats = statsResult[0] || {
      daysLogged: 0,
      totalEntries: 0,
      completeDays: 0,
    };

    return NextResponse.json({
      from,
      to,
      breakdown,
      stats,
      logs,
    });
  } catch (error) {
    console.error('Error in reading-log range API:', error);
    return NextResponse.json(
      { error: 'Failed to fetch logs for date range' },
      { status: 500 }
    );
  }
}
