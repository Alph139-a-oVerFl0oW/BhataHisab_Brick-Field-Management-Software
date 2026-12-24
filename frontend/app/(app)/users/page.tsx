import { ui } from '@/lib/ui';
import { get, requireUser } from '@/lib/api';
import { UserBoard, type Person, type Shift } from '@/components/UserBoard';

export const generateMetadata = async () => ({ title: (await ui()).tr('Users & access') });
export default async function Users() {
  const me = await requireUser(['ceo']);
  const { users, shifts } = await get<{ users: Person[]; shifts: Shift[] }>('users');
  return <UserBoard users={users} shifts={shifts} me={me.id} />;
}
