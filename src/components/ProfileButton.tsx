import { useState, useRef, useEffect } from "react";
import { useAuthStore } from "../stores/authStore";
import { api } from "../api/client";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";

type ProfileForm = {
  username: string;
  bio?: string;
};

const profileSchema: yup.ObjectSchema<ProfileForm> = yup
  .object({
    username: yup.string().required("Введите имя пользователя").min(2, "Минимум 2 символа"),
    bio: yup.string().optional(),
  })
  .required();

export default function ProfileButton() {
  const { user, checkSession } = useAuthStore();
  const [isOpen, setIsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<ProfileForm>({
    resolver: yupResolver(profileSchema),
    defaultValues: {
      username: user?.username || "",
      bio: user?.bio || "",
    },
  });

  useEffect(() => {
    if (isOpen && user) {
      reset({
        username: user.username,
        bio: user.bio || "",
      });
    }
  }, [isOpen, user, reset]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsEditing(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  const handleUpdateProfile = async (data: ProfileForm) => {
    try {
      await api.updateProfile(data);
      await checkSession();
      setIsEditing(false);
    } catch (error) {
      console.error("Failed to update profile:", error);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      await api.uploadAvatar(file);
      await checkSession();
    } catch (error) {
      console.error("Failed to upload avatar:", error);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  if (!user) return null;

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-sm"
      >
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl.startsWith("http") ? user.avatarUrl : `${API_URL}${user.avatarUrl}`}
            alt={user.username}
            className="w-6 h-6 rounded-full"
          />
        ) : (
          <div className="w-6 h-6 rounded-full bg-slate-600 flex items-center justify-center">
            <span className="text-xs text-white">
              {user.username.charAt(0).toUpperCase()}
            </span>
          </div>
        )}
        <span className="text-white">{user.username}</span>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-slate-800 border border-slate-700 rounded-lg shadow-lg z-50">
          {!isEditing ? (
            <div className="p-4">
              <div className="flex items-center gap-4 mb-4">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl.startsWith("http") ? user.avatarUrl : `${API_URL}${user.avatarUrl}`}
                    alt={user.username}
                    className="w-16 h-16 rounded-full"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-slate-700 flex items-center justify-center">
                    <span className="text-2xl text-white">
                      {user.username.charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
                <div className="flex-1">
                  <h3 className="font-semibold text-white">{user.username}</h3>
                  <p className="text-sm text-slate-400">{user.email}</p>
                </div>
              </div>
              {user.bio && (
                <p className="text-sm text-slate-300 mb-4">{user.bio}</p>
              )}
              <div className="flex gap-2">
                <label className="flex-1 px-3 py-2 rounded bg-slate-700 hover:bg-slate-600 text-sm text-center cursor-pointer text-white">
                  {isUploading ? "Загрузка..." : "Изменить фото"}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarUpload}
                    disabled={isUploading}
                  />
                </label>
                <button
                  onClick={() => setIsEditing(true)}
                  className="flex-1 px-3 py-2 rounded bg-sky-600 hover:bg-sky-700 text-sm text-white"
                >
                  Редактировать
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit(handleUpdateProfile)}
              className="p-4 space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Имя пользователя
                </label>
                <input
                  {...register("username")}
                  className={`w-full px-3 py-2 rounded border bg-white/5 outline-none focus:ring-2 focus:ring-sky-500 text-white ${
                    errors.username ? "border-red-500" : "border-white/10"
                  }`}
                />
                {errors.username && (
                  <p className="text-xs text-red-400 mt-1">{errors.username.message}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  О себе
                </label>
                <textarea
                  {...register("bio")}
                  rows={3}
                  className="w-full px-3 py-2 rounded border border-white/10 bg-white/5 outline-none focus:ring-2 focus:ring-sky-500 text-white resize-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="flex-1 px-3 py-2 rounded bg-slate-700 hover:bg-slate-600 text-sm text-white"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 px-3 py-2 rounded bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-sm text-white"
                >
                  {isSubmitting ? "Сохранение..." : "Сохранить"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

