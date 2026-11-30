/**
 * Discriminated payloads per ActionType (R-A).
 *
 * `actionType` сам по себе — дискриминатор (хранится отдельно от payload
 * в Approval/AgentAction), поэтому здесь — только формы полезной нагрузки.
 * Не меняем формат записанных в БД payload'ов.
 */
import type { ActionType } from "./permissions.ts";
import type { TaskStatus } from "./tasks.ts";
import type { MacControl } from "./mac-control.ts";
import type { UserbotDm } from "./userbot-dm.ts";
import type { CodeTask } from "./code-task.ts";
import type { DnsChange } from "./cloudflare-dns.ts";
import type { TaxiTariff } from "./taxi.ts";
import type { ShopOptionPick, ShopService } from "./shop.ts";
import type { DeliveryTariff } from "./delivery.ts";

export interface SendMessagePayload {
  chatId?: number;
  text: string;
  replyToMessageId?: number;
  /**
   * T-410: отправить через MTProto-userbot, чтобы сообщение выглядело как от
   * личного аккаунта владельца. Только оркестратор — остальным `forbidden`
   * (`dispatch/telegram.ts`). Подтверждение человека обязательно В ЛЮБОМ
   * режиме, включая `auto`: `payloadForcesApproval` взводит `forceApproval`,
   * а `evaluateGate` проверяет его ДО ветвлений по режиму.
   *
   * Аудит 2026-09-11: здесь стояло «`requires approval in semi_auto mode`» —
   * правило было записано слабее, чем оно есть, и ровно в том поле, ради
   * которого его дважды чинили (SEC-4, T-602). Читатель планировал бы
   * отправку от лица владельца без человека в `auto`.
   *
   * То же правило действует для `SET_REACTION` и `DELETE_MESSAGE` — набор
   * лежит в `USERBOT_FORCE_APPROVAL` (permissions.ts), и он здесь источник
   * правды, а не эти три подписи.
   */
  via_userbot?: boolean;
}
export interface SetReactionPayload {
  chatId?: number;
  messageId: number;
  emoji: string;
  /**
   * C30: принудительно через MTProto-userbot (любой эмодзи, включая Premium,
   * в обход белого списка Bot API).
   *
   * Голос владельца: только оркестратор, подтверждение человека в любом
   * режиме — см. `USERBOT_FORCE_APPROVAL` (permissions.ts) и разбор у
   * `SendMessagePayload.via_userbot` выше по файлу.
   *
   * Аудит 2026-09-14: без флага реакция тоже может уйти с аккаунта владельца —
   * и уже БЕЗ человека. Здесь стояло «откатывается на userbot только по
   * ошибке», а `handleSetReaction` (lib/dispatch/telegram.ts) у оркестратора
   * уходит в userbot в двух случаях: эмодзи вне белого списка Bot API — сразу,
   * без попытки ботом, — и ошибка Bot API. Гейт видит payload без
   * `via_userbot` и апрув не требует. Остальным ролям обе ветки закрыты.
   * Это решение, а не недосмотр: реакция обратима, и ради неё фолбэк оставлен,
   * тогда как у `DELETE_MESSAGE` его убрали (разбор там же, в
   * `handleDeleteMessage`). Но читать этот флаг как «единственную дверь к
   * аккаунту владельца» для реакций нельзя.
   */
  via_userbot?: boolean;
}
export interface EditMessagePayload {
  chatId?: number;
  messageId: number;
  text: string;
}
export interface PinMessagePayload {
  chatId?: number;
  messageId: number;
  disableNotification?: boolean;
}
export interface DeleteMessagePayload {
  chatId?: number;
  messageId: number;
  /**
   * C30: принудительно через MTProto-userbot. Позволяет удалять служебные
   * сообщения (вход/выход/пин/фото), недоступные Bot API. При false/undefined
   * диспатчер идёт по Bot API и откатывается на userbot только по ошибке.
   *
   * Голос владельца: только оркестратор, подтверждение человека в любом
   * режиме — см. `USERBOT_FORCE_APPROVAL` (permissions.ts) и разбор у
   * `SendMessagePayload.via_userbot` выше по файлу.
   */
  via_userbot?: boolean;
}
export interface ForwardMessagePayload {
  chatId?: number;
  /** Пиннится к чату-источнику; необязателен — см. build-payload.ts. */
  fromChatId?: number;
  messageId: number;
}
export interface CreatePollPayload {
  chatId?: number;
  question: string;
  options: string[];
  isAnonymous?: boolean;
}
export interface CreateTaskPayload {
  chatId?: number;
  createdBy?: string;
  title: string;
  description?: string | null;
  parentId?: string | null;
  assignedTo?: string | null;
  priority?: number;
  inputPayload?: unknown;
}
export interface AssignTaskPayload {
  taskId: string;
  assignedTo: string;
}
export interface UpdateTaskStatusPayload {
  taskId: string;
  status: TaskStatus;
  output?: unknown;
  error?: string | null;
}
export interface RequestReviewPayload {
  taskId: string;
  comment?: string;
}
export interface CommentTaskPayload {
  taskId: string;
  text: string;
}
export interface SendPhotoPayload {
  chatId?: number;
  source: { url: string } | { base64: string };
  caption?: string;
  replyToMessageId?: number;
}
export interface CreateTeamChannelPayload {
  title: string;
  about?: string;
  /** Роли, чьи боты добавляются админами канала (smm/design/copy/…). */
  roles: string[];
}
export interface PublishToChannelPayload {
  channelId: number;
  text: string;
  photoUrl?: string;
  photoBase64?: string;
  /** Промпт для генерации обложки-превью (OpenAI растр → SVG-фолбэк). */
  coverPrompt?: string;
  /** Заголовок для дизайнерского баннера-обложки (DeLabs-стиль, чёткий текст). */
  coverTitle?: string;
  /** Подзаголовок баннера (опц.). */
  coverSubtitle?: string;
  /**
   * Стиль обложки-баннера: "illustrated" (по умолч.) — фон-иллюстрация из пула +
   * оверлей заголовка/даты/лого; "clean" — строгий SVG-баннер без картинки.
   */
  coverStyle?: "illustrated" | "clean";
}
export interface SendDocumentPayload {
  chatId?: number;
  content: string;
  filename: string;
  caption?: string;
  replyToMessageId?: number;
}
export interface GenerateSvgImagePayload {
  chatId?: number;
  svg: string;
  caption?: string;
  replyToMessageId?: number;
}
export interface GenerateImagePayload {
  provider?: "openai" | "higgsfield";
  higgsfieldBilling?: "credits" | "unlimited";
  chatId?: number;
  prompt: string;
  caption?: string;
  replyToMessageId?: number;
  size?: "1024x1024" | "1024x1536" | "1536x1024" | "auto";
  quality?: "low" | "medium" | "high" | "auto";
  background?: "transparent" | "opaque" | "auto";
}

export interface DelegateToRolePayload {
  /** Target agent key (CHARACTERS[*].key). */
  role: string;
  /** Что нужно сделать (free-form, рус/eng). */
  task: string;
  /** Дополнительный контекст. */
  context?: string;
  // Аудит 2026-08-10: тут было _depth?: number — «internal: depth in handoff
  // chain (set by dispatch, not by LLM)». Не ставил его никто: в схеме
  // инструмента поля нет, dispatch его не писал, и единственная запись во всём
  // репозитории была в тесте, который читавший его гейт и «проверял». Глубину
  // держит `_delegation_path` / DispatchCtx.delegationChain — она растёт на
  // каждом хопе, в отличие от счётчика, который не рос никогда.
  /**
   * C28 back-compat: ordered list of agent keys traversed in this delegation
   * chain (root first → current sender last). Used as a fallback when
   * DispatchCtx.delegationChain is absent. Set by the dispatcher, not by LLM.
   */
  _delegation_path?: string[];
  /**
   * C28: parent task id when the delegating agent is itself executing a task.
   * Lets the orchestrator stitch the delegated task into the tree.
   */
  _parent_task_id?: string;
  /**
   * C29: when set, this delegation has been rerouted from the originally
   * requested role (which was unavailable). The value is the original role.
   * Used by downstream tooling/UX to surface the reroute.
   */
  _rerouted_from?: string;
}

export interface SplitTaskPayload {
  /** Task title (for the parent task). */
  title: string;
  /** Optional description (propagated to each child as context). */
  description?: string;
  /** Chat to anchor the tasks to. Defaults to DispatchCtx.chatId. */
  chatId?: number;
  /** Target roles — one child task is dispatched per role, in parallel. */
  roles: string[];
  /** Additional free-form context appended to each child delegation. */
  context?: string;
}

export interface ListRecentMessagesPayload {
  /** Chat to read from. Defaults to DispatchCtx.chatId. */
  chat_id?: number;
  /** Unix timestamp (ms). Only messages with ts >= since are returned. */
  since?: number;
  /**
   * Which message kinds to return:
   *  - "service" — messages whose text starts with "[service]" (joins/leaves/pins)
   *  - "text"    — all other (non-service) messages
   *  - "all"     — everything
   * Default: ["service"].
   */
  kinds?: Array<"text" | "service" | "all">;
  /** Max rows to return (default 50, hard cap 200). */
  limit?: number;
}

export interface WriteWikiPayload {
  /** "_team" or the current agent's own key. */
  scope: string;
  /** Page slug (may include subpath like "projects/foo"). */
  slug: string;
  /** Page title. */
  title: string;
  /** Markdown body. */
  content: string;
}

/**
 * Команда из закрытого списка lib/mac-control.ts. `_userId`/`_delegated`
 * дописывает tool-loop так же, как у MAC_RUN_CLAUDE.
 */
export type MacControlPayload = MacControl & { _userId?: string; _delegated?: boolean };

/**
 * Личное сообщение от аккаунта владельца (lib/userbot-dm.ts). `username` уже
 * нормализован; `_userId`/`_delegated` дописывает tool-loop — хендлер по ним
 * проверяет, что просил сам владелец из своей лички.
 */
export type UserbotSendDmPayload = UserbotDm & { _userId?: string; _delegated?: boolean };

/**
 * CLOUDFLARE_DNS: заявка, собранная buildDnsChange (lib/cloudflare-dns.ts);
 * `_userId`/`_delegated` дописывает tool-loop, как у USERBOT_SEND_DM.
 */
export type CloudflareDnsPayload = DnsChange & { _userId?: string; _delegated?: boolean };

/**
 * CODE_TASK: задача на код для Mac (lib/code-task.ts); `_userId`/`_delegated`
 * дописывает tool-loop, как у USERBOT_SEND_DM.
 */
export type CodeTaskPayload = CodeTask & { _userId?: string; _delegated?: boolean };

/** ORDER_TAXI: нормализованные адреса, ключ тарифа и цена из TAXI_QUOTE. */
export interface OrderTaxiPayload {
  from: string;
  to: string;
  tariff: TaxiTariff;
  price_rub: number;
  _userId?: string;
  _delegated?: boolean;
}

/**
 * ORDER_FOOD: товары из SHOP_QUOTE (id, название и цена ровно из расчёта),
 * количество и доставка. Хендлер сверяет всё это с расчётом ещё раз.
 */
export interface OrderFoodPayload {
  service: ShopService;
  /** Ресторан Еды — название ровно как в SHOP_QUOTE; у Лавки поля нет. */
  place?: string;
  /** price_rub — за штуку с доплатами за опции; options — только у блюд Еды, как в SHOP_QUOTE. */
  lines: Array<{ id: string; name: string; qty: number; price_rub: number; options?: ShopOptionPick[] }>;
  delivery_rub: number;
  /** Итог к оплате из SHOP_CHECKOUT: доставка и сборы уже внутри. Он и подписывается. */
  total_rub: number;
  _userId?: string;
  _delegated?: boolean;
}

/**
 * MARKET_PURCHASE: товары Маркета из SHOP_QUOTE {service: "market"} и
 * delivery_rub — сколько владелец готов заплатить за доставку (Маркет
 * показывает её только на оформлении).
 */
export interface MarketPurchasePayload {
  lines: Array<{ id: string; name: string; qty: number; price_rub: number }>;
  delivery_rub: number;
  _userId?: string;
  _delegated?: boolean;
}

/**
 * ORDER_DELIVERY: адреса, тариф и цена из DELIVERY_QUOTE; comment — необязательный
 * комментарий курьеру, подписывается вместе с заказом.
 */
export interface OrderDeliveryPayload {
  from: string;
  to: string;
  tariff: DeliveryTariff;
  price_rub: number;
  comment?: string;
  _userId?: string;
  _delegated?: boolean;
}

export interface MacRunClaudePayload {
  allowFallback?: boolean;
  provider?: "claude" | "codex";
  /** Absolute path to project on the Mac (must be under MAC_PROJECT_ROOTS). */
  project: string;
  /** Prompt to feed into the `claude` CLI on stdin. */
  prompt: string;
  /** Stage-A permission mode forwarded to the Mac daemon. */
  mode: "ask" | "accept_edits" | "plan" | "auto" | "bypass";
  /** Triggering Telegram user_id (whitelist check). Set by tool-loop. */
  _userId?: string;
  /**
   * true, если ход пришёл делегированием (DELEGATE_TO_ROLE или @-упоминание),
   * а не напрямую от человека. Ставит tool-loop по длине delegationChain;
   * читает payloadForcesApproval — opt-in MAC_AUTONOMOUS на такие вызовы не
   * распространяется.
   */
  _delegated?: boolean;
}

/**
 * T-701: GRANT_PERMISSION — `perm` agent grants/revokes an action-type
 * for a target agent at runtime. ALWAYS approval-gated.
 */
export interface GrantPermissionPayload {
  /** Target agent key (must be a known role from CHARACTERS). */
  target_agent_key: string;
  /** Action type to grant/revoke (must be a known ACTION_TYPE). */
  action_type: string;
  /** Whether the target may invoke the action at all. */
  allowed: boolean;
  /** Whether each invocation needs explicit human approval. */
  requires_approval: boolean;
  /** Free-form rationale (min 10 chars, audited). */
  reason: string;
}

/**
 * T-703: CHANGE_AGENT_STATUS — `perm` agent enables/disables a target agent
 * or changes its autonomy mode at runtime. ALWAYS approval-gated.
 *
 * At least one of `new_status` or `new_autonomy_mode` MUST be provided.
 */
export interface ChangeAgentStatusPayload {
  /** Target agent key (must be a known role from CHARACTERS). */
  target_agent_key: string;
  /** New status; if omitted, status is unchanged. */
  new_status?: "active" | "disabled";
  /** New autonomy mode for scope=agent; if omitted, autonomy is unchanged. */
  new_autonomy_mode?: "locked" | "manual" | "semi_auto" | "auto";
  /** Free-form rationale (min 10 chars, audited). */
  reason: string;
}

export interface SchedulePostPayload {
  /** Channel ID or username (@channel_name) where to post. */
  channel: string;
  /** Content to post at the scheduled time. */
  content: string;
  /** Unix timestamp when the post should be sent. */
  scheduledAt: number;
}

/**
 * Напоминание в чат-источник. `chatId` — только то, что назвала модель: хендлер
 * пиннит адресат к ctx.chatId и лишь пишет в лог, если они разошлись.
 */
export interface CreateReminderPayload {
  chatId?: number;
  /** Текст напоминания. */
  text: string;
  /** Когда отправить, Unix-время в мс (разобрано из `at` в buildPayload). */
  remindAt: number;
}

export interface CancelReminderPayload {
  chatId?: number;
  id: string;
}

/** Снять слежение за заказом. Пиннится к чату вызова, как и напоминание. */
export interface CancelOrderWatchPayload {
  chatId?: number;
  id: string;
}

/**
 * T-702: aieng proposes a new system-prompt for any agent. Mandatory
 * approval; on approval the agent_prompts row's applied_at is set. Actual
 * hot-swap of the running agent prompt is wired by T-705.
 */
export interface UpdateAgentPromptPayload {
  /** Target agent key (CHARACTERS[*].key). */
  target_agent_key: string;
  /** Proposed new system prompt (50..8000 chars). */
  new_prompt: string;
  /** Reason for the change (>=20 chars, operator accountability). */
  reason: string;
}

/**
 * T-701: CREATE_DIAGNOSTIC_TASK — any agent explicitly requests an
 * investigation into a previously-failed action. Routes to a responsible
 * role (or `target_agent_key` when supplied) and optionally carries a
 * `suggested_fix` for the resolver to apply. Creating a task is not an
 * external side-effect → allowed for all roles, never approval-gated.
 */
export interface CreateDiagnosticTaskPayload {
  /** agent_actions.id of the failed action to investigate. */
  failed_action_id: string;
  /** Free-form hypothesis about the root cause (min 10 chars). */
  hypothesis: string;
  /** Optional explicit assignee; defaults to the category's responsible role. */
  target_agent_key?: string;
  /** Optional concrete fix the resolver may apply (action + payload). */
  suggested_fix?: { action: string; payload: Record<string, unknown> };
}

/**
 * T-511: orchestrator reviews and merges PRs from other agents.
 * Validates pre-push checklist and merges if green, comments if red.
 */
export interface ReviewAndMergePrPayload {
  /** GitHub PR number to review. */
  pr_number: number;
  /** Optional reason for manual review trigger. */
  reason?: string;
}

/**
 * T-512: orchestrator queues a local ad-hoc role for the agent-team runtime.
 * ALWAYS approval-gated; restricted to orchestrator.
 */
export interface SpawnRolePayload {
  /** Human-readable role name — sanitised to a slug `[a-z0-9-]` before use. */
  name: string;
  /** Full system prompt for the temporary character (non-empty). */
  system_prompt: string;
  /** Free-form task hint stored in the local role queue. */
  task_hint?: string;
  /** Provider selected by the local runtime; omitted = internal. */
  provider?: "internal" | "claude" | "codex";
}

export type PayloadByType = {
  SEND_MESSAGE: SendMessagePayload;
  SET_REACTION: SetReactionPayload;
  EDIT_MESSAGE: EditMessagePayload;
  PIN_MESSAGE: PinMessagePayload;
  DELETE_MESSAGE: DeleteMessagePayload;
  FORWARD_MESSAGE: ForwardMessagePayload;
  CREATE_POLL: CreatePollPayload;
  CREATE_TASK: CreateTaskPayload;
  ASSIGN_TASK: AssignTaskPayload;
  UPDATE_TASK_STATUS: UpdateTaskStatusPayload;
  REQUEST_REVIEW: RequestReviewPayload;
  COMMENT_TASK: CommentTaskPayload;
  SEND_PHOTO: SendPhotoPayload;
  SEND_DOCUMENT: SendDocumentPayload;
  CREATE_TEAM_CHANNEL: CreateTeamChannelPayload;
  PUBLISH_TO_CHANNEL: PublishToChannelPayload;
  GENERATE_SVG_IMAGE: GenerateSvgImagePayload;
  GENERATE_IMAGE: GenerateImagePayload;
  DELEGATE_TO_ROLE: DelegateToRolePayload;
  WRITE_WIKI: WriteWikiPayload;
  SPLIT_TASK: SplitTaskPayload;
  LIST_RECENT_MESSAGES: ListRecentMessagesPayload;
  MAC_RUN_CLAUDE: MacRunClaudePayload;
  /**
   * MAC_STOP не принимает параметров от модели, но tool-loop дописывает в
   * payload `_userId` — по нему хендлер сверяется с MAC_USER_IDS. Тип говорил
   * `Record<string, never>`, поэтому хендлеру приходилось читать поле через
   * `as any`, а вызывающая сторона могла забыть его дописать, и никто бы не
   * заметил: `isUserAllowed(undefined)` — это тихий «forbidden», то есть
   * мёртвый аварийный тормоз (уже случалось, SEC-audit LOW-2).
   */
  MAC_STOP: { _userId?: string; _delegated?: boolean };
  MAC_CONTROL: MacControlPayload;
  USERBOT_SEND_DM: UserbotSendDmPayload;
  CLOUDFLARE_DNS: CloudflareDnsPayload;
  ORDER_TAXI: OrderTaxiPayload;
  TAXI_CANCEL: { _userId?: string; _delegated?: boolean };
  SAMOKAT_REQUEST_ORDER: {quote_id:string;quote_digest:string;summary:string;amount_rub:number;_userId?:string;_delegated?:boolean};
  ORDER_FOOD: OrderFoodPayload;
  MARKET_PURCHASE: MarketPurchasePayload;
  ORDER_DELIVERY: OrderDeliveryPayload;
  DELIVERY_CANCEL: { _userId?: string; _delegated?: boolean };
  CODE_TASK: CodeTaskPayload;
  SCHEDULE_POST: SchedulePostPayload;
  CREATE_REMINDER: CreateReminderPayload;
  CANCEL_REMINDER: CancelReminderPayload;
  CANCEL_ORDER_WATCH: CancelOrderWatchPayload;
  GRANT_PERMISSION: GrantPermissionPayload;
  UPDATE_AGENT_PROMPT: UpdateAgentPromptPayload;
  CHANGE_AGENT_STATUS: ChangeAgentStatusPayload;
  REVIEW_AND_MERGE_PR: ReviewAndMergePrPayload;
  CREATE_DIAGNOSTIC_TASK: CreateDiagnosticTaskPayload;
  SPAWN_ROLE: SpawnRolePayload;
};

export type PayloadFor<T extends ActionType> = PayloadByType[T];
