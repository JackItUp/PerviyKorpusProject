import { percentage } from '../utils/studyProgress';
import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { studyApi } from '../api';
import { errorMessage } from '../api/client';
import type { AnswerResult, Rating } from '../types';

const RATINGS: { value: Rating; label: string; className: string }[] = [
  { value: 'DONT_KNOW', label: 'Не знаю', className: 'bg-red-100 text-red-700 hover:bg-red-200' },
  { value: 'HARD', label: 'Трудно', className: 'bg-orange-100 text-orange-700 hover:bg-orange-200' },
  { value: 'KNOW', label: 'Знаю', className: 'bg-green-100 text-green-700 hover:bg-green-200' },
  { value: 'EASY', label: 'Легко', className: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' },
];

const RESULT_TEXT: Record<AnswerResult['result'], { text: string; className: string }> = {
  CORRECT: { text: 'Правильно!', className: 'text-green-600' },
  PARTIAL: { text: 'Частично верно', className: 'text-orange-500' },
  INCORRECT: { text: 'Ошибка!', className: 'text-red-600' },
};

export default function StudyPage() {
  const { id } = useParams<{ id: string }>();
  const deckId = id!;
  const navigate = useNavigate();
  const qc = useQueryClient();

  // Набор карточек фиксируется на время сессии
  const sessionQuery = useQuery({
    queryKey: ['study', deckId],
    queryFn: () => studyApi.session(deckId),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [selectedOptions, setSelectedOptions] = useState<number[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [score, setScore] = useState(0);
  const [error, setError] = useState('');

  const savedAnswers = currentIndex + (result ? 1 : 0);

  const resetCardState = () => {
    setIsFlipped(false);
    setSelectedOptions([]);
    setInputValue('');
    setResult(null);
    setError('');
  };

  const handleNext = () => {
    setCurrentIndex((prev) => prev + 1);
    resetCardState();
  };

  const reviewMutation = useMutation({
    mutationFn: ({ cardId, rating }: { cardId: number; rating: Rating }) => studyApi.review(cardId, rating),
    onSuccess: (review) => {
      if (review.rating === 'KNOW' || review.rating === 'EASY') setScore((s) => s + 1);
      handleNext();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const answerMutation = useMutation({
    mutationFn: ({ cardId, body }: { cardId: number; body: { selectedOptionIds?: number[]; text?: string } }) =>
      studyApi.answer(cardId, body),
    onSuccess: (res) => {
      setError('');
      setResult(res);
      if (res.result === 'CORRECT') setScore((s) => s + 1);
    },
    onError: (err) => setError(errorMessage(err)),
  });

  if (sessionQuery.isLoading || sessionQuery.isFetching) {
    return <p className="text-gray-500 text-center py-10">Загрузка...</p>;
  }
  if (sessionQuery.isError) {
    return (
      <div className="text-center py-10">
        <p className="text-red-500 mb-4">{errorMessage(sessionQuery.error)}</p>
        <Link to="/" className="text-blue-600 hover:underline">Вернуться к колодам</Link>
      </div>
    );
  }

  const cards = sessionQuery.data?.cards ?? [];

  if (cards.length === 0) {
    return (
      <div className="text-center py-10">
        В колоде нет карточек. <Link to={`/decks/${deckId}`} className="text-blue-600">Добавить карточки</Link>
      </div>
    );
  }

  // Экран окончания колоды
  if (currentIndex >= cards.length) {
    return (
      <div className="text-center py-10 bg-white p-8 rounded-xl shadow-lg border border-gray-100 max-w-lg mx-auto mt-10">
        <h2 className="text-2xl font-bold mb-4">Колода пройдена!</h2>
        <p className="text-xl mb-6">
          Пройдено карточек: {cards.length} из {cards.length} (100%)<br />
          Положительных ответов: <span className="font-bold text-green-600">{score}</span> из {cards.length} ({percentage(score, cards.length)}%)
        </p>
        <div className="flex gap-4 justify-center">
          <button
            onClick={() => {
              setCurrentIndex(0);
              setScore(0);
              resetCardState();
              qc.invalidateQueries({ queryKey: ['study', deckId] });
            }}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
          >
            Пройти еще раз
          </button>
          <button onClick={() => navigate('/')} className="bg-gray-200 text-gray-800 px-6 py-2 rounded-lg hover:bg-gray-300">
            Вернуться к колодам
          </button>
        </div>
      </div>
    );
  }

  const currentCard = cards[currentIndex];
  const busy = reviewMutation.isPending || answerMutation.isPending;
  const correctIds = new Set(result?.correctOptionIds ?? []);

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <Link to={`/decks/${deckId}`} className="text-blue-600 flex items-center gap-1 hover:underline">
          <ArrowLeft size={16} /> Назад к карточкам
        </Link>
        <span className="text-gray-500 font-medium">
          {sessionQuery.data?.deckTitle} · {currentIndex + 1} / {cards.length}
        </span>
      </div>

      <div className="mb-4 text-sm text-gray-600" aria-live="polite">
        <p>Пройдено карточек: {savedAnswers} из {cards.length} ({percentage(savedAnswers, cards.length)}%)</p>
        <p>Положительных ответов: {score} из {savedAnswers} ({percentage(score, savedAnswers)}%)</p>
        <progress aria-label="Прохождение колоды" className="w-full" value={savedAnswers} max={cards.length} />
        <p className="text-xs">Для обычных карточек «Знаю» и «Легко» считаются правильными; для остальных — результат проверки.</p>
      </div>
      <div className="bg-white p-8 rounded-xl shadow-lg border border-gray-100 min-h-[300px] flex flex-col justify-center">
        <h2 className="text-xl font-semibold mb-6 text-center whitespace-pre-wrap">{currentCard.question}</h2>

        {error && <p role="alert" className="text-red-500 text-center mb-4">{error}</p>}

        {/* Обычная карточка: самооценка */}
        {currentCard.type === 'NORMAL' && (
          <div className="text-center">
            {!isFlipped ? (
              <button onClick={() => setIsFlipped(true)} className="bg-blue-100 text-blue-700 px-6 py-2 rounded-lg font-medium hover:bg-blue-200">
                Показать ответ
              </button>
            ) : (
              <div>
                <p className="text-lg text-green-700 bg-green-50 p-4 rounded-lg mb-6 whitespace-pre-wrap">{currentCard.answer}</p>
                <div className="flex flex-wrap gap-3 justify-center">
                  {RATINGS.map((r) => (
                    <button
                      key={r.value}
                      disabled={busy}
                      onClick={() => reviewMutation.mutate({ cardId: currentCard.id, rating: r.value })}
                      className={`px-5 py-2 rounded-lg font-medium disabled:opacity-50 ${r.className}`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Варианты ответа: проверяет сервер */}
        {currentCard.type === 'MULTIPLE_CHOICE' && (
          <div className="space-y-3">
            {currentCard.options.map((option) => {
              const selected = selectedOptions.includes(option.id);
              let style = 'border-gray-200 hover:bg-gray-50';
              if (result) {
                if (correctIds.has(option.id)) style = 'border-green-500 bg-green-50';
                else if (selected) style = 'border-red-500 bg-red-50';
                else style = 'border-gray-200 opacity-60';
              } else if (selected) {
                style = 'border-blue-500 bg-blue-50';
              }
              return (
                <label key={option.id} className={`flex items-center p-3 border-2 rounded-lg cursor-pointer transition ${style}`}>
                  <input
                    type="checkbox"
                    checked={selected}
                    disabled={busy || !!result}
                    onChange={(e) => {
                      if (e.target.checked) setSelectedOptions([...selectedOptions, option.id]);
                      else setSelectedOptions(selectedOptions.filter((oid) => oid !== option.id));
                    }}
                    className="w-5 h-5 text-blue-600 rounded mr-3"
                  />
                  <span>{option.text}</span>
                </label>
              );
            })}

            {!result ? (
              <button
                disabled={busy || selectedOptions.length === 0}
                onClick={() => answerMutation.mutate({ cardId: currentCard.id, body: { selectedOptionIds: selectedOptions } })}
                className="w-full mt-4 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                Ответить
              </button>
            ) : (
              <div className="text-center mt-4">
                <p className={`font-bold mb-4 ${RESULT_TEXT[result.result].className}`}>{RESULT_TEXT[result.result].text}</p>
                <button onClick={handleNext} className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">Дальше</button>
              </div>
            )}
          </div>
        )}

        {/* Ввод ответа: проверяет сервер */}
        {currentCard.type === 'TEXT_INPUT' && (
          <div className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!busy && !result && inputValue.trim()) {
                  answerMutation.mutate({ cardId: currentCard.id, body: { text: inputValue } });
                }
              }}
            >
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                disabled={busy || !!result}
                autoFocus
                placeholder="Введите ваш ответ..."
                className="w-full border-2 border-gray-300 rounded-lg p-3 text-lg focus:border-blue-500 focus:outline-none"
              />
              {!result && (
                <button
                  type="submit"
                  disabled={busy || !inputValue.trim()}
                  className="w-full mt-3 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  Проверить
                </button>
              )}
            </form>
            {result && (
              <div className="text-center mt-4">
                <p className={`font-bold mb-2 ${RESULT_TEXT[result.result].className}`}>{RESULT_TEXT[result.result].text}</p>
                <p className="text-gray-600 mb-4">
                  Правильный ответ: <span className="font-medium text-black">{result.correctAnswer}</span>
                </p>
                <button onClick={handleNext} className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">Дальше</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
