import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, X, Trash2, Check } from 'lucide-react';
import { cardsApi, decksApi } from '../api';
import { errorMessage } from '../api/client';
import type { Card, CardType, CreateCardRequest } from '../types';

const cardSchema = z.object({
  question: z.string().trim().min(1, 'Вопрос обязателен').max(2000, 'Максимум 2000 символов'),
  answer: z.string().max(2000, 'Максимум 2000 символов').optional(),
  options: z
    .array(
      z.object({
        text: z.string().max(500, 'Максимум 500 символов'),
        correct: z.boolean(),
      }),
    )
    .optional(),
});

type CardForm = z.infer<typeof cardSchema>;

const TYPE_LABELS: Record<CardType, string> = {
  NORMAL: 'Обычная',
  MULTIPLE_CHOICE: 'Варианты',
  TEXT_INPUT: 'Ввод текста',
};

const DEFAULT_OPTIONS = [
  { text: '', correct: false },
  { text: '', correct: false },
];

export default function DeckDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const deckId = id!;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deckEditing, setDeckEditing] = useState(false);
  const [deckTitle, setDeckTitle] = useState('');
  const [deckDescription, setDeckDescription] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [pageError, setPageError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [cardType, setCardType] = useState<CardType>('NORMAL');
  const [formError, setFormError] = useState('');

  const deckQuery = useQuery({ queryKey: ['deck', deckId], queryFn: () => decksApi.get(deckId) });
  const cardsQuery = useQuery({ queryKey: ['cards', deckId], queryFn: () => cardsApi.list(deckId) });

  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<CardForm>({
    resolver: zodResolver(cardSchema),
    defaultValues: { options: DEFAULT_OPTIONS },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'options' });

  const closeModal = () => {
    reset({ question: '', answer: '', options: DEFAULT_OPTIONS });
    setEditingId(null);
    setCardType('NORMAL');
    setFormError('');
    setIsModalOpen(false);
  };

  const createCard = useMutation({
    mutationFn: (body: CreateCardRequest) => editingId === null ? cardsApi.create(deckId, body) : cardsApi.update(editingId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cards', deckId] });
      qc.invalidateQueries({ queryKey: ['deck', deckId] });
      qc.invalidateQueries({ queryKey: ['decks'] });
      qc.removeQueries({ queryKey: ['study', deckId] });
      closeModal();
    },
    onError: (err) => setFormError(errorMessage(err)),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['cards', deckId] });
    qc.invalidateQueries({ queryKey: ['deck', deckId] });
    qc.invalidateQueries({ queryKey: ['decks'] });
    qc.invalidateQueries({ queryKey: ['groups'] });
    qc.removeQueries({ queryKey: ['study', deckId] });
  };
  const deleteCard = useMutation({ mutationFn: cardsApi.remove, onSuccess: refresh,
    onError: (err) => setPageError(errorMessage(err)) });
  const deleteDeck = useMutation({ mutationFn: () => decksApi.remove(deckId), onSuccess: () => { refresh(); navigate('/'); },
    onError: (err) => setPageError(errorMessage(err)) });
  const updateDeck = useMutation({ mutationFn: () => decksApi.update(deckId, { title: deckTitle, description: deckDescription, tags: tagsText.split(',').map(t => t.trim()).filter(Boolean) }), onSuccess: () => { refresh(); setDeckEditing(false); },
    onError: (err) => { refresh(); setPageError(errorMessage(err)); } });
  const editCard = (card: Card) => {
    setEditingId(card.id);
    setCardType(card.type);
    reset({ question: card.question, answer: card.answer ?? '', options: card.options.length ? card.options.map(o => ({ text: o.text, correct: o.correct })) : DEFAULT_OPTIONS });
    setFormError(''); setIsModalOpen(true);
  };
  const onSubmit = (data: CardForm) => {
    setFormError('');
    if (cardType === 'MULTIPLE_CHOICE') {
      const options = (data.options ?? [])
        .map((o) => ({ text: o.text.trim(), correct: o.correct }))
        .filter((o) => o.text !== '');
      if (options.length < 2 || options.length > 10) {
        setFormError('Нужно от 2 до 10 вариантов ответа');
        return;
      }
      if (!options.some((o) => o.correct)) {
        setFormError('Отметьте хотя бы один верный вариант');
        return;
      }
      createCard.mutate({ type: cardType, question: data.question, options });
    } else {
      const answer = data.answer?.trim();
      if (!answer) {
        setFormError('Введите правильный ответ');
        return;
      }
      createCard.mutate({ type: cardType, question: data.question, answer });
    }
  };

  if (deckQuery.isError) {
    return (
      <div className="text-center py-10">
        <p className="text-red-500 mb-4">{errorMessage(deckQuery.error, 'Колода не найдена')}</p>
        <Link to="/" className="text-blue-600 hover:underline">Вернуться к колодам</Link>
      </div>
    );
  }

  const cards = cardsQuery.data ?? [];
  const deck = deckQuery.data;

  return (
    <div>
      <Link to="/" className="text-blue-600 flex items-center gap-1 mb-4 hover:underline">
        <ArrowLeft size={16} /> Назад к колодам
      </Link>

      <div className="flex justify-between items-start mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold">{deckQuery.data?.title ?? 'Колода'}</h1>
          {deckQuery.data?.description && <p className="text-gray-500 mt-1">{deckQuery.data.description}</p>}
        </div>
        <div className="flex gap-2 shrink-0">
          {cards.length > 0 && (
            <Link to={`/decks/${deckId}/study`} className="bg-green-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-green-700">
              Учить колоду
            </Link>
          )}
          <button onClick={() => setIsModalOpen(true)} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700">
            <Plus size={18} /> Добавить
          </button>
        </div>
      </div>

      {pageError && <p role="alert" className="text-red-600 mb-4">{pageError}</p>}
      {deck && <div className="mb-4 space-y-3">
        <p className="text-sm text-gray-600">Теги: {deck.tags?.join(', ') || 'Нет тегов'}</p>
        <div className="flex gap-4">
          <button className="text-blue-600" onClick={() => { setDeckTitle(deck.title); setDeckDescription(deck.description ?? ''); setTagsText((deck.tags ?? []).join(', ')); setPageError(''); setDeckEditing(true); }}>Редактировать колоду и теги</button>
          <button className="text-red-600" disabled={deleteDeck.isPending || updateDeck.isPending} onClick={() => { if (confirm('Удалить колоду, все карточки и историю их оценок?')) deleteDeck.mutate(); }}>Удалить колоду</button>
        </div>
        {deckEditing && <form className="space-y-2 bg-white p-4 rounded-lg border" onSubmit={e => { e.preventDefault(); setPageError(''); updateDeck.mutate(); }}>
          <label className="block">Название<input required maxLength={100} value={deckTitle} onChange={e => setDeckTitle(e.target.value)} className="block w-full border rounded p-2" /></label>
          <label className="block">Описание<textarea maxLength={1000} value={deckDescription} onChange={e => setDeckDescription(e.target.value)} className="block w-full border rounded p-2" /></label>
          <label className="block">Теги через запятую (до 20, по 50 символов)<input value={tagsText} onChange={e => setTagsText(e.target.value)} className="block w-full border rounded p-2" /></label>
          <button disabled={updateDeck.isPending || !deckTitle.trim() || tagsText.split(',').map(t=>t.trim()).filter(Boolean).some(t=>t.length>50) || tagsText.split(',').filter(t=>t.trim()).length>20} className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50">Сохранить</button>
          <button type="button" disabled={updateDeck.isPending} onClick={() => setDeckEditing(false)} className="ml-3">Отмена</button>
        </form>}
      </div>}
      {cardsQuery.isLoading ? (
        <p className="text-gray-500 text-center py-10">Загрузка...</p>
      ) : cardsQuery.isError ? (
        <p className="text-red-500 text-center py-10">{errorMessage(cardsQuery.error)}</p>
      ) : cards.length === 0 ? (
        <p className="text-gray-500 text-center py-10">В этой колоде пока нет карточек.</p>
      ) : (
        <div className="space-y-3">
          {cards.map((card) => (
            <div key={card.id} className="p-4 bg-white rounded-lg shadow border border-gray-100">
              <div className="flex justify-end gap-3 text-sm">
                <button className="text-blue-600" onClick={() => editCard(card)}>Редактировать</button>
                <button className="text-red-600" disabled={deleteCard.isPending} onClick={() => { if (confirm('Удалить карточку и историю её оценок?')) deleteCard.mutate(card.id); }}>Удалить</button>
              </div>
              <span className="text-xs font-bold text-blue-500 uppercase tracking-wider mb-2 block">
                {TYPE_LABELS[card.type]}
              </span>
              <p className="font-medium text-gray-800 whitespace-pre-wrap">{card.question}</p>
              {card.type === 'MULTIPLE_CHOICE' ? (
                <ul className="mt-2 space-y-1">
                  {card.options.map((o) => (
                    <li key={o.id} className={`text-sm flex items-center gap-1 ${o.correct ? 'text-green-700 font-medium' : 'text-gray-500'}`}>
                      {o.correct ? <Check size={14} /> : <span className="w-[14px]" />} {o.text}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-gray-500 mt-1 text-sm whitespace-pre-wrap">Ответ: {card.answer}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-lg p-6 w-full max-w-lg my-8">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">{editingId === null ? 'Новая карточка' : 'Редактирование карточки'}</h2>
              <button disabled={createCard.isPending} onClick={closeModal} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium mb-1">Тип карточки</label>
              <select
                value={cardType}
                onChange={(e) => setCardType(e.target.value as CardType)}
                className="w-full border rounded-lg p-2 bg-gray-50"
              >
                <option value="NORMAL">Обычная (вопрос — ответ, самооценка)</option>
                <option value="MULTIPLE_CHOICE">С вариантами ответа</option>
                <option value="TEXT_INPUT">С вводом текста</option>
              </select>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {formError && <p className="text-red-500 text-sm">{formError}</p>}

              <div>
                <label className="block text-sm font-medium mb-1">Вопрос *</label>
                <textarea
                  {...register('question')}
                  className="w-full border rounded-lg p-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  rows={2}
                />
                {errors.question && <p className="text-red-500 text-sm mt-1">{errors.question.message}</p>}
              </div>

              {cardType !== 'MULTIPLE_CHOICE' && (
                <div>
                  <label className="block text-sm font-medium mb-1">Правильный ответ *</label>
                  <textarea
                    {...register('answer')}
                    className="w-full border rounded-lg p-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    rows={2}
                  />
                  {errors.answer && <p className="text-red-500 text-sm mt-1">{errors.answer.message}</p>}
                </div>
              )}

              {cardType === 'MULTIPLE_CHOICE' && (
                <div className="space-y-3">
                  <label className="block text-sm font-medium">Варианты ответа (отметьте верные)</label>
                  {fields.map((field, index) => (
                    <div key={field.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        {...register(`options.${index}.correct`)}
                        className="w-5 h-5 text-green-600 rounded"
                      />
                      <input
                        {...register(`options.${index}.text`)}
                        placeholder={`Вариант ${index + 1}`}
                        className="flex-1 border rounded-lg p-2"
                      />
                      <button type="button" onClick={() => remove(index)} className="text-red-500 hover:bg-red-50 p-2 rounded">
                        <Trash2 size={18} />
                      </button>
                    </div>
                  ))}
                  {fields.length < 10 && (
                    <button
                      type="button"
                      onClick={() => append({ text: '', correct: false })}
                      className="text-sm text-blue-600 flex items-center gap-1 hover:underline mt-2"
                    >
                      <Plus size={14} /> Добавить вариант
                    </button>
                  )}
                </div>
              )}

              <div className="flex gap-2 justify-end pt-4 border-t mt-4">
                <button type="button" disabled={createCard.isPending} onClick={closeModal} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">
                  Отмена
                </button>
                <button type="submit" disabled={createCard.isPending} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
                  {createCard.isPending ? 'Сохранение...' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
