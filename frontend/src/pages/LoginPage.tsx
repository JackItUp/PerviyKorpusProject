import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuthStore } from '../store/authStore';
import { authApi } from '../api';
import { errorMessage } from '../api/client';

const loginSchema = z.object({
  login: z.string().trim().min(1, 'Укажите имя пользователя или email'),
  password: z.string().min(1, 'Введите пароль'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const { setTokens, setUser } = useAuthStore();
  const [serverError, setServerError] = useState('');

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    try {
      setServerError('');
      const tokens = await authApi.login(data);
      setTokens(tokens.accessToken, tokens.refreshToken);
      setUser(await authApi.me());
      navigate('/');
    } catch (err) {
      setServerError(errorMessage(err, 'Неверный логин или пароль'));
    }
  };

  return (
    <div className="max-w-md mx-auto mt-10 p-6 bg-white rounded-lg shadow">
      <h1 className="text-2xl font-bold mb-6 text-center">Вход</h1>

      {serverError && <p className="text-red-500 text-center mb-4">{serverError}</p>}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Имя пользователя или email</label>
          <input {...register('login')} autoComplete="username" className="w-full border rounded-lg p-2" />
          {errors.login && <p className="text-red-500 text-sm mt-1">{errors.login.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Пароль</label>
          <input type="password" autoComplete="current-password" {...register('password')} className="w-full border rounded-lg p-2" />
          {errors.password && <p className="text-red-500 text-sm mt-1">{errors.password.message}</p>}
        </div>

        <button type="submit" disabled={isSubmitting} className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">
          {isSubmitting ? 'Загрузка...' : 'Войти'}
        </button>
      </form>

      <p className="text-center mt-4 text-sm text-gray-600">
        Нет аккаунта? <Link to="/register" className="text-blue-600 hover:underline">Зарегистрироваться</Link>
      </p>
    </div>
  );
}
