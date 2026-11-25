import Dashboard from '../components/Dashboard';
import { getSnapshot } from '../lib/snapshot';

export const revalidate = 300;

export default async function Page() {
  const s = await getSnapshot();
  return <Dashboard s={s} />;
}
