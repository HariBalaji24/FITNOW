/* The whole app works in Indian Standard Time, so "today" is the same for the
   server, the database queries and the people using it. */
export const TZ = "Asia/Kolkata";

export const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
