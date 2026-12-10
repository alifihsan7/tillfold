export const parseAmount = (value: string) => Number(value.replace(/\D/g, "")) || 0;

export const groupDigits = (value: string | number) => {
  const digits = String(value).replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

/** The server's note that the same purchase was just recorded, or null for any other failure. */
export const duplicateNote = async (response: Response) => {
  if (response.status !== 409) return null;
  const data = await response.clone().json().catch(() => null);
  return data?.detail?.code === "possible_duplicate" ? String(data.detail.message) : null;
};

export const errorText = async (response: Response, fallback: string) => {
  const data = await response.json().catch(() => null);
  return typeof data?.detail === "string" ? data.detail : fallback;
};
