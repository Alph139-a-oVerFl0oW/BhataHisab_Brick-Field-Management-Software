'use client';
import { useState } from 'react';
import { useUi } from './UiProvider';
import { ActionForm } from './ActionForm';
import { Photo } from './Photo';
import { saveProfile } from '@/app/actions';
import type { User } from '@/lib/api';

export function ProfileForm({ me }: { me: User }) {
  const { tr } = useUi();
  const [username, setUsername] = useState(me.username);
  const boss = me.role === 'ceo';
  return (
    <ActionForm action={saveProfile} submit={tr('Save profile')} keep>
      <div className="fields">
        <Photo name={me.name} value={me.photo} />
        {boss ? <>
          <label>{tr('Full name')}<input name="name" required maxLength={120} defaultValue={me.name} autoComplete="name" /></label>
          <label>{tr('Designation')}<input name="designation" maxLength={120} defaultValue={me.designation ?? ''} /></label>
          <label className="wide">{tr('Email or username')}{' '}<span className="hint">{tr('you sign in with this')}</span><input name="username" required maxLength={80} value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" autoComplete="username" spellCheck={false} /></label>
          {username.trim().toLowerCase() !== me.username && <label className="wide">{tr('Current password')}{' '}<span className="hint">{tr('needed to change how you sign in')}</span><input name="current" type="password" required autoComplete="current-password" /></label>}
        </> : <p className="wide muted">{tr('Ask the CEO to change your name, sign-in email or role.')}</p>}
        <label className="wide">{tr('Phone')}<input name="phone" type="tel" maxLength={30} defaultValue={me.phone ?? ''} autoComplete="tel" /></label>
      </div>
    </ActionForm>
  );
}
