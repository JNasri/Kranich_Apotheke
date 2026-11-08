import { toast, ToastOptions } from "react-toastify";

interface PromiseToastProps {
  promise: Promise<unknown>;
  pending: string;
  success?: string;
  error: string;
  options?: ToastOptions;
}

export const promiseToast = ({
  promise,
  pending,
  success,
  error,
  options,
}: PromiseToastProps) => {
  return toast.promise(
    promise,
    {
      pending,
      error,
      ...(success ? { success } : {}),
    },
    {
      position: "top-center",
      autoClose: 2000,
      ...options,
    },
  );
};
