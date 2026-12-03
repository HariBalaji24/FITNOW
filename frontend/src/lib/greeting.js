/* The name to greet someone with: their profile first name, else the first word of their account
   name. Placeholder names (user, test...) are skipped, so nobody is greeted as "user". */
const PLACEHOLDER = /^(user|username|test|tester|guest|admin|null|undefined|name|none)$/i;

const clean = (s) => {
  const first = String(s || "").trim().split(/\s+/)[0];
  return first && !PLACEHOLDER.test(first) ? first : "";
};

export const greetingName = (details, accountName) => clean(details?.firstname) || clean(accountName);

/* "Good morning, Asha" or just "Good morning" when there is no usable name. Uses the browser's clock. */
export const greet = (name) => {
  const h = new Date().getHours();
  const hello = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  return name ? `${hello}, ${name}` : hello;
};
