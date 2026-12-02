export interface CartLine {
  menu_item_id: string;
  name: string;
  quantity: number;
  size_id: number | null;
  topping_ids: number[];
  removed_ingredient_ids: number[];
  note: string;
}
export function addCartLine(lines: CartLine[], incoming: CartLine): CartLine[] {
  const key = (line: CartLine) =>
    JSON.stringify([
      line.menu_item_id,
      line.size_id,
      [...line.topping_ids].sort((a, b) => a - b),
      [...line.removed_ingredient_ids].sort((a, b) => a - b),
      line.note.trim(),
    ]);
  const index = lines.findIndex((line) => key(line) === key(incoming));
  if (index >= 0) {
    const quantity = lines[index].quantity + incoming.quantity;
    if (quantity > 20) throw new Error('Tối đa 20 phần cho một lựa chọn món.');
    return lines.map((line, i) => (i === index ? { ...line, quantity } : line));
  }
  if (lines.length >= 30) throw new Error('Tối đa 30 lựa chọn món trong một lần đặt.');
  return [...lines, incoming];
}
