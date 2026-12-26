/* "1 exercise", "3 exercises". Pass the plural when it is not just an added s. */
export const plural = (n, one, many = `${one}s`) => `${n} ${Number(n) === 1 ? one : many}`;
