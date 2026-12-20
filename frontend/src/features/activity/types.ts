/** Shapes of the roadmaps service's activity API (snake_case as sent). Dates are YYYY-MM-DD. */

export type ActivityDay = { date: string; count: number };

export type Activity = {
  start: string;
  end: string;
  timezone: string;
  total: number;
  /** Only days with at least one service explored. */
  days: ActivityDay[];
};
