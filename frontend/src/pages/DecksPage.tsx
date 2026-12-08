import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X, FolderPlus, Trash2 } from 'lucide-react';
import { decksApi, groupsApi } from '../api';
import { errorMessage } from '../api/client';
import type { Deck, Group } from '../types';

// Ограничения совпадают с бэкендом
const deckSchema = z.object({
  title: z.string().trim().min(1, 'Название обязательно').max(100, 'Максимум 100 символов'),
  description: z.string().trim().max(1000, 'Максимум 1000 символов').optional(),
});

const groupSchema = z.object({
  name: z.string().trim().min(1, 'Название группы обязательно').max(100, 'Максимум 100 символов'),
});

type DeckForm = z.infer<typeof deckSchema>;
type GroupForm = z.infer<typeof groupSchema>;

function cardsLabel(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} карточка`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} карточки`;
  return `${n} карточек`;
}

export default function DecksPage() {
  const qc = useQueryClient();
  const [isDeckModalOpen, setIsDeckModalOpen] = useState(false);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [parentId, setParentId] = useState<number | null>(null);
  const [tagFilter, setTagFilter] = useState('');

  const decksQuery = useQuery({ queryKey: ['decks'], queryFn: decksApi.list });
  const groupsQuery = useQuery({ queryKey: ['groups'], queryFn: groupsApi.list });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['decks'] });
    qc.invalidateQueries({ queryKey: ['groups'] });
  };

  const deckForm = useForm<DeckForm>({ resolver: zodResolver(deckSchema) });
  const groupForm = useForm<GroupForm>({ resolver: zodResolver(groupSchema) });

  const createDeck = useMutation({
    mutationFn: (data: DeckForm) =>
      decksApi.create({ title: data.title, description: data.description || undefined }),
    onSuccess: () => {
      invalidate();
      deckForm.reset();
      setIsDeckModalOpen(false);
    },
    onError: (err) => deckForm.setError('root', { message: errorMessage(err) }),
  });

  const createGroup = useMutation({
    mutationFn: (data: GroupForm) => groupsApi.create(data.name, parentId),
    onSuccess: () => {
      invalidate();
      groupForm.reset();
      setParentId(null);
      setIsGroupModalOpen(false);
    },
    onError: (err) => groupForm.setError('root', { message: errorMessage(err) }),
  });

  const moveDeck = useMutation({
    mutationFn: ({ deckId, groupId }: { deckId: number; groupId: number | null }) =>
      decksApi.moveToGroup(deckId, groupId),
    onSuccess: invalidate,
    onError: (err) => setError(errorMessage(err)),
  });

  const deleteGroup = useMutation({
    mutationFn: (groupId: number) => groupsApi.remove(groupId),
    onSuccess: invalidate,
    onError: (err) => setError(errorMessage(err)),
  });

  if (decksQuery.isLoading || groupsQuery.isLoading) {
    return <p className="text-gray-500 text-center py-10">Загрузка...</p>;
  }
  if (decksQuery.isError || groupsQuery.isError) {
    return (
      <p className="text-red-500 text-center py-10">
        {errorMessage(decksQuery.error ?? groupsQuery.error, 'Не удалось загрузить колоды')}
      </p>
    );
  }

  const decks = (decksQuery.data ?? []).filter(d => !tagFilter.trim() || (d.tags ?? []).some(t => t.toLocaleLowerCase().includes(tagFilter.trim().toLocaleLowerCase())));
  const groups = groupsQuery.data ?? [];
  const groupPath = (g: Group): string => {
    const parent = groups.find(p => p.id === g.parentId);
    return parent ? `${groupPath(parent)} / ${g.name}` : g.name;
  };
  const ungrouped = decks.filter((d) => d.groupId === null);

  const renderDeck = (deck: Deck) => (
    <div key={deck.id} className="bg-white rounded-lg shadow hover:shadow-md transition flex flex-col justify-between">
      <Link to={`/decks/${deck.id}`} className="p-4 block">
        <h3 className="font-semibold text-lg">{deck.title}</h3>
        {deck.description && <p className="text-gray-500 text-sm mb-2">{deck.description}</p>}
        <p className="text-blue-600 text-sm">{cardsLabel(deck.cardCount)}</p>
        {!!deck.tags?.length && <p className="text-xs text-gray-600 mt-2">{deck.tags.join(' · ')}</p>}
      </Link>

      <div className="px-4 pb-4 mt-auto">
        <select
          value={deck.groupId ?? ''}
          disabled={moveDeck.isPending}
          onChange={(e) =>
            moveDeck.mutate({ deckId: deck.id, groupId: e.target.value ? Number(e.target.value) : null })
          }
          className="w-full text-xs border rounded p-1 text-gray-600 bg-gray-50 focus:outline-none"
        >
          <option value="">Без группы</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>{groupPath(g)}</option>
          ))}
        </select>
      </div>
    </div>
  );

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Мои колоды</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setIsGroupModalOpen(true)}
            className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-gray-200"
          >
            <FolderPlus size={18} /> Группа
          </button>
          <button
            onClick={() => setIsDeckModalOpen(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700"
          >
            <Plus size={18} /> Создать колоду
          </button>
        </div>
      </div>

      <input aria-label="Фильтр по тегу" placeholder="Фильтр по тегу" value={tagFilter} onChange={e => setTagFilter(e.target.value)} className="border rounded p-2 mb-4 w-full" />
      {error && (
        <p className="text-red-500 mb-4 flex justify-between">
          {error}
          <button onClick={() => setError('')} className="text-gray-400"><X size={16} /></button>
        </p>
      )}

      {decks.length === 0 && groups.length === 0 ? (
        <p className="text-gray-500 text-center py-10">У вас пока ничего нет.</p>
      ) : (
        <div className="space-y-8">
          {[...groups].sort((a,b) => groupPath(a).localeCompare(groupPath(b))).map((group) => {
            const groupDecks = decks.filter((d) => d.groupId === group.id);
            return (
              <div key={group.id} className="bg-gray-100/50 p-4 rounded-xl border border-gray-200">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                    <span className="w-2 h-6 bg-blue-500 rounded-full inline-block"></span>
                    {groupPath(group)}
                  </h2>
                  <button
                    onClick={() => {
                      if (confirm(`Удалить группу «${group.name}»? Колоды останутся без группы, дочерние группы станут корневыми.`)) {
                        deleteGroup.mutate(group.id);
                      }
                    }}
                    title="Удалить группу"
                    className="text-gray-400 hover:text-red-500 p-1"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
                {groupDecks.length === 0 ? (
                  <p className="text-sm text-gray-500 italic">В этой группе пока нет колод.</p>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">{groupDecks.map(renderDeck)}</div>
                )}
              </div>
            );
          })}

          {ungrouped.length > 0 && (
            <div>
              <h2 className="text-xl font-bold text-gray-800 mb-4">Без группы</h2>
              <div className="grid gap-4 md:grid-cols-2">{ungrouped.map(renderDeck)}</div>
            </div>
          )}
        </div>
      )}

      {/* Модалка создания колоды */}
      {isDeckModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Новая колода</h2>
              <button onClick={() => setIsDeckModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={deckForm.handleSubmit((d) => createDeck.mutate(d))} className="space-y-4">
              {deckForm.formState.errors.root && (
                <p className="text-red-500 text-sm">{deckForm.formState.errors.root.message}</p>
              )}
              <div>
                <label className="block text-sm font-medium mb-1">Название *</label>
                <input {...deckForm.register('title')} className="w-full border rounded-lg p-2 focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                {deckForm.formState.errors.title && <p className="text-red-500 text-sm mt-1">{deckForm.formState.errors.title.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Описание</label>
                <textarea {...deckForm.register('description')} className="w-full border rounded-lg p-2 focus:ring-2 focus:ring-blue-500 focus:outline-none" rows={2} />
                {deckForm.formState.errors.description && <p className="text-red-500 text-sm mt-1">{deckForm.formState.errors.description.message}</p>}
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setIsDeckModalOpen(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">Отмена</button>
                <button type="submit" disabled={createDeck.isPending} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">Создать</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Модалка создания группы */}
      {isGroupModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Новая группа</h2>
              <button onClick={() => setIsGroupModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={groupForm.handleSubmit((d) => createGroup.mutate(d))} className="space-y-4">
              {groupForm.formState.errors.root && (
                <p className="text-red-500 text-sm">{groupForm.formState.errors.root.message}</p>
              )}
              <div>
                <label className="block text-sm font-medium mb-1">Название группы *</label>
                <input {...groupForm.register('name')} placeholder="Например: Математика" className="w-full border rounded-lg p-2 focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                {groupForm.formState.errors.name && <p className="text-red-500 text-sm mt-1">{groupForm.formState.errors.name.message}</p>}
              </div>
              <label className="block text-sm">Родительская группа
                <select value={parentId ?? ''} onChange={e => setParentId(e.target.value ? Number(e.target.value) : null)} className="w-full border rounded p-2 mt-1">
                  <option value="">Корневая группа</option>
                  {groups.map(g => <option key={g.id} value={g.id}>{groupPath(g)}</option>)}
                </select>
              </label>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setIsGroupModalOpen(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">Отмена</button>
                <button type="submit" disabled={createGroup.isPending} className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 disabled:opacity-50">Создать</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
