import {
  Booking,
  MaintenanceBlock,
  Resource,
  SmartFindQuery,
  SmartFindResult,
  TimetableBlock,
} from '@/types';
import { isWindowBlocked } from './conflictEngine';
import { addDays, getISTNow, timeToMinutes } from './time';

/**
 * Parses natural-language Smart Find queries such as:
 * "I need a room for 40 people with a projector and Wi-Fi tomorrow between 10 AM and 12 PM."
 */
export function parseNaturalLanguageQuery(text: string): Partial<SmartFindQuery> {
  const lower = text.toLowerCase();
  const ist = getISTNow();

  const parsed: Partial<SmartFindQuery> = {};

  // Participants
  const capMatch = lower.match(/(\d+)\s*(people|persons|students|seats|participants|members|pax)/);
  if (capMatch) {
    parsed.participants = Number(capMatch[1]);
  }

  // Date
  if (lower.includes('tomorrow')) {
    parsed.date = addDays(ist.dateStr, 1);
  } else if (lower.includes('today')) {
    parsed.date = ist.dateStr;
  }

  // Time range e.g. "10 am and 12 pm" or "2:30 pm to 4 pm"
  const timeMatches = [...lower.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/g)];
  if (timeMatches.length >= 2) {
    const to24 = (m: RegExpMatchArray) => {
      let h = Number(m[1]);
      const min = Number(m[2] || 0);
      const meridiem = m[3];
      if (meridiem === 'pm' && h !== 12) h += 12;
      if (meridiem === 'am' && h === 12) h = 0;
      return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    };
    parsed.startTime = to24(timeMatches[0]);
    parsed.endTime = to24(timeMatches[1]);
  }

  // Equipment detection
  const eqMap: Array<{ keywords: string[]; slug: string }> = [
    { keywords: ['projector', 'screen'], slug: 'projector' },
    { keywords: ['wi-fi', 'wifi', 'internet'], slug: 'wifi' },
    { keywords: ['ac', 'air condition', 'cooling'], slug: 'ac' },
    { keywords: ['computer', 'pc', 'desktop', 'workstation', 'lab'], slug: 'computers' },
    { keywords: ['whiteboard', 'board'], slug: 'whiteboard' },
    { keywords: ['mic', 'microphone', 'audio', 'speaker'], slug: 'mic' },
    { keywords: ['smart display', 'tv', 'interactive'], slug: 'smart_display' },
    { keywords: ['iot', 'arduino', 'esp32', 'sensor'], slug: 'iot_kits' },
    { keywords: ['charging', 'power', 'plug'], slug: 'charging' },
  ];
  const matchedEq: string[] = [];
  eqMap.forEach(({ keywords, slug }) => {
    if (keywords.some((k) => lower.includes(k))) matchedEq.push(slug);
  });
  if (matchedEq.length > 0) parsed.requiredEquipment = matchedEq;

  // Category hints
  if (lower.includes('auditorium')) parsed.category = 'Auditorium';
  else if (lower.includes('seminar')) parsed.category = 'Seminar Halls';
  else if (lower.includes('conference') || lower.includes('meeting')) parsed.category = 'Conference Rooms';
  else if (lower.includes('library')) parsed.category = 'Library Discussion Rooms';
  else if (lower.includes('basketball') || lower.includes('sport')) parsed.category = 'Sports Facilities';
  else if (lower.includes('iot') || lower.includes('electronic')) parsed.category = 'Electronics Laboratories';
  else if (lower.includes('computer') || lower.includes('cyber') || lower.includes('ai')) {
    parsed.category = 'Computer Laboratories';
  } else if (lower.includes('classroom')) parsed.category = 'Classrooms';

  return parsed;
}

/**
 * Rule-based Smart Resource Recommendation engine (zero paid API dependencies).
 */
export function runSmartFind(
  query: SmartFindQuery,
  resources: Resource[],
  bookings: Booking[],
  maintenance: MaintenanceBlock[],
  timetable: TimetableBlock[]
): SmartFindResult[] {
  const candidates = resources.filter((r) => !r.isArchived);
  const startMin = timeToMinutes(query.startTime);
  const endMin = timeToMinutes(query.endTime);

  const scored: SmartFindResult[] = candidates
    .map((resource) => {
      const withinHours =
        startMin >= timeToMinutes(resource.openTime) &&
        endMin <= timeToMinutes(resource.closeTime) &&
        endMin > startMin;

      const block = isWindowBlocked(
        resource,
        query.date,
        query.startTime,
        query.endTime,
        bookings,
        maintenance,
        timetable
      );

      const isAvailable = withinHours && !block.blocked;
      const meetsCapacity = resource.capacity >= query.participants;

      // Equipment coverage
      const resourceEqSlugs = new Set(resource.equipment.map((e) => e.slug));
      const matchedEquipment = query.requiredEquipment.filter((req) =>
        resourceEqSlugs.has(req)
      );
      const eqRatio =
        query.requiredEquipment.length === 0
          ? 1
          : matchedEquipment.length / query.requiredEquipment.length;

      // Weighted scoring out of 100
      let score = 0;
      if (isAvailable) score += 45;
      if (meetsCapacity) {
        // Prefer right-sized rooms over massive over-provisioning (e.g. 40 people -> 50-70 cap > 500 auditorium)
        const ratio = query.participants / Math.max(resource.capacity, 1);
        score += 20 + Math.round(ratio * 10);
      } else {
        score -= 30;
      }

      score += Math.round(eqRatio * 20);

      if (query.category && resource.category === query.category) {
        score += 10;
      }
      if (query.building && resource.building === query.building) {
        score += 5;
      }

      const reasons: string[] = [];
      if (isAvailable) {
        reasons.push('Available for your selected time');
      } else if (!withinHours) {
        reasons.push('Outside operating hours');
      } else {
        reasons.push(block.reason || 'Conflict at requested time');
      }

      if (meetsCapacity) {
        reasons.push(`accommodates ${resource.capacity} people`);
      } else {
        reasons.push(`capacity ${resource.capacity} is below ${query.participants}`);
      }

      if (query.requiredEquipment.length > 0) {
        if (eqRatio === 1) {
          reasons.push('includes all required equipment');
        } else if (matchedEquipment.length > 0) {
          reasons.push(
            `matches ${matchedEquipment.length}/${query.requiredEquipment.length} requested equipment items`
          );
        } else {
          reasons.push('missing requested equipment');
        }
      }

      return {
        resource,
        score,
        matchLabel: '',
        explanation: `${reasons.join(', ')}.`,
        isAvailable,
      };
    })
    .filter((item) => item.isAvailable && item.resource.capacity >= query.participants)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item, idx) => ({
      ...item,
      matchLabel:
        idx === 0
          ? `Best Match – ${item.resource.name}`
          : idx === 1
          ? `Strong Alternative – ${item.resource.name}`
          : `Recommended Option – ${item.resource.name}`,
    }));

  return scored;
}
