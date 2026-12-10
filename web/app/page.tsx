import { Browser } from '@/components/Browser';

// The whole app is one page: the browser. Where it is lives in ?u= and in
// the tab's history, not in Next's routes.
export default function Page() {
  return <Browser />;
}
