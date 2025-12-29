import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../stores/authStore";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";

type LoginForm = { email: string; password: string };
type FromState = { from?: { pathname?: string } };

const loginSchema: yup.ObjectSchema<LoginForm> = yup
  .object({
    email: yup.string().required("Введите email").email("Некорректный email"),
    password: yup
      .string()
      .required("Введите пароль")
      .min(6, "Минимум 6 символов"),
  })
  .required();

export default function Login() {
  const { login, error, isLoading } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation() as unknown as { state?: FromState };
  const {
    register: rhfRegister,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    defaultValues: { email: "", password: "" },
    resolver: yupResolver(loginSchema),
    mode: "onBlur",
  });
  const [localError, setLocalError] = useState<string | null>(null);

  async function onSubmit(values: LoginForm) {
    setLocalError(null);
    try {
      await login(values.email, values.password);
      const to = location.state?.from?.pathname || "/dashboard";
      navigate(to, { replace: true });
    } catch (err) {
      setLocalError(error || "Не удалось войти. Проверьте данные.");
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-slate-900">
      <div className="w-full max-w-md bg-slate-800 border border-slate-700 rounded-xl p-4 sm:p-6 shadow-lg">
        <h2 className="text-xl sm:text-2xl font-semibold mb-4 text-center text-white">Вход</h2>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
          <div className="relative pb-5">
            <input
              className={`w-full px-3 py-2 rounded border bg-white/5 outline-none focus:ring-2 focus:ring-sky-500 text-white ${
                errors.email ? "border-red-500" : "border-white/10"
              }`}
              type="email"
              placeholder="Email"
              aria-invalid={!!errors.email}
              {...rhfRegister("email")}
            />
            {errors.email && (
              <div className="absolute left-1 -bottom-2 text-xs text-red-400">
                {errors.email.message}
              </div>
            )}
          </div>
          <div className="relative pb-5">
            <input
              className={`w-full px-3 py-2 rounded border bg-white/5 outline-none focus:ring-2 focus:ring-sky-500 text-white ${
                errors.password ? "border-red-500" : "border-white/10"
              }`}
              type="password"
              placeholder="Пароль"
              aria-invalid={!!errors.password}
              {...rhfRegister("password")}
            />
            {errors.password && (
              <div className="absolute left-1 -bottom-2 text-xs text-red-400">
                {errors.password.message}
              </div>
            )}
          </div>
          {(error || localError) && (
            <div className="text-red-400 text-sm">{error || localError}</div>
          )}
          <button
            type="submit"
            disabled={isLoading || isSubmitting}
            className="mt-1 inline-flex items-center justify-center px-4 py-2 rounded bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-medium"
          >
            {isLoading || isSubmitting ? "Входим…" : "Войти"}
          </button>
        </form>
        <p className="mt-3 text-sm text-center text-white/70">
          Нет аккаунта?{" "}
          <Link className="text-sky-400 hover:underline" to="/register">
            Зарегистрироваться
          </Link>
        </p>
      </div>
    </div>
  );
}
