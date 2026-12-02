import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { listNotesPageFor } from '../lib/data/index.js';
import { currentPerson } from '../lib/data/person.js';
import { getLocale, t } from '../lib/i18n/index.js';

import { NoteForm } from './note-form.jsx';
import { PrintButton } from './print-button.jsx';
import { WalletCard } from './wallet-card.tsx';

export const dynamic = 'force-dynamic';

type NotesPage = {
  readonly notes: readonly { readonly id: number; readonly body: string }[];
  readonly nextCursor: number | null;
};

const listNotesPage = listNotesPageFor as (ownerId: string, cursor: number | null) => Promise<NotesPage>;

export default async function Page({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = getLocale();
  const person = await currentPerson();
  const before = (await searchParams)?.before;
  const cursor = typeof before === 'string' && /^[1-9][0-9]*$/u.test(before) && Number.isSafeInteger(Number(before)) ? Number(before) : null;
  const { notes, nextCursor } = await listNotesPage(person.id, cursor);

  return (
    <main className="starting-page print-page" data-tellop-app-marker="ok">
      <h1>{t('app.title', locale)}</h1>
      <p className="tagline">{t('app.tagline', locale)}</p>

      <section className="mt-9 flex flex-col gap-6">
        <header className="flex flex-col items-start gap-3">
          <Badge variant="outline">{t('stellar.testNetwork', locale)}</Badge>
          <p className="m-0 text-sm text-muted-foreground">{t('stellar.testMoneyApp', locale)}</p>
        </header>

        <WalletCard locale={locale} />
      </section>

      <Card className="mt-9">
        <CardHeader>
          <CardTitle>
            {person.name === null ? t('notes.headingYours', locale) : t('notes.headingFor', locale, { name: person.name })}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {notes.length === 0 ? (
            <p className="empty">{t('notes.empty', locale)}</p>
          ) : (
            <ul className="notes">
              {notes.map((note) => (
                <li key={note.id}>{note.body}</li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {nextCursor !== null ? <a href={`/?before=${nextCursor}`}>{t('notes.older', locale)}</a> : null}

      <NoteForm locale={locale} />
      <PrintButton locale={locale} />
    </main>
  );
}
