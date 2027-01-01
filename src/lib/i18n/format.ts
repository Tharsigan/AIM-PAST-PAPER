export function formatMessage(
  message: string,
  values: Record<string, string | number>,
) {
  return message.replace(/\{([^}]+)\}/g, (placeholder, key: string) => {
    const value = values[key];
    return value === undefined ? placeholder : String(value);
  });
}
