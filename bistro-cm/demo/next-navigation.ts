// Înlocuitor pentru next/navigation în varianta demo (fără server): navigarea schimbă doar vederea curentă.
export const nav = { go: (_: string) => {} };
export const useRouter = () => ({ push: (url: string) => nav.go(url), replace: (url: string) => nav.go(url) });
