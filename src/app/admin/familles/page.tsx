import { redirect } from 'next/navigation';

// La liste des familles fait désormais partie du tableau de bord « Utilisateurs ».
export default function FamiliesRedirect() {
  redirect('/admin');
}
