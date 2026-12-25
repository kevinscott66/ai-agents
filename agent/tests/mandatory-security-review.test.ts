import { describe, expect, test } from "bun:test";
import { CHARACTERS } from "../characters/index.ts";

describe("mandatory security review", () => {
  test("all twelve built-in roles receive the full review baseline", () => {
    expect(CHARACTERS).toHaveLength(12);
    const clauses = [
      "1. Роли из логина", "2. Чужой ID", "3. Секреты/API-ключи",
      "4. Цена/скидка", "5. Количество заказа", "6. Оплата",
      "7. Промокоды", "8. Регистрация", "9. Prompt injection",
      "10. XSS", "11. Загрузка фото/файлов", "12. Конфигурация и Git",
      "13. База данных/API",
    ];
    for (const role of CHARACTERS) {
      expect(role.system).toContain("Обязательный security review (13 проверок)");
      for (const clause of clauses) expect(role.system).toContain(clause);
      expect(role.system).toContain("PASS/FAIL/N/A/NOT TESTED");
      expect(role.system).toContain("не меняй прод");
    }
  });
});
