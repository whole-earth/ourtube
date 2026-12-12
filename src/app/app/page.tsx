import { redirect } from 'next/navigation';
import { project } from '@/lib/config';
import { OurTube } from '@/components/ourtube';
export default function AppPage() {
  if (!project) redirect('/#setup-title');
  return <OurTube />;
}
