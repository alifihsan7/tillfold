export const parseAmount = (value: string) => Number(value.replace(/\D/g, "")) || 0;

export const groupDigits = (value: string | number) => {
  const digits = String(value).replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

export const errorText = async (response: Response, fallback: string) => {
  const data = await response.json().catch(() => null);
  return typeof data?.detail === "string" ? data.detail : fallback;
};
