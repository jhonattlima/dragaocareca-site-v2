import {
  GuildApiClient,
  GuildApiError,
  normalizeGuildRecord,
  type GuildRecord,
} from "../lib/guild-api.ts";
import { backendError } from "../lib/pocketbase.ts";
type Options = {
  sort?: string;
  limit?: number;
  where?: Record<string, string>;
  fields?: string;
};
type Result<T> = { data: T; error: ReturnType<typeof backendError> | null };
// Only explicit domain resources are allowed. Legacy UI collection labels do not reach SQL or generic CRUD.
const resources: Record<string, string> = {
  dc_profiles: "/admin/members",
  dc_members_public: "/members",
  dc_achievements: "/admin/achievements",
  dc_achievements_public: "/public/achievements",
  dc_profile_achievements: "/admin/member-achievements",
  dc_member_achievements_public: "/member-achievements",
  dc_entries: "/top5",
  dc_films: "/films",
  dc_film_sessions: "/film-sessions",
  dc_film_reviews: "/film-reviews",
  dc_reviews_public: "/public/reviews",
  dc_support_periods: "/support-periods",
  dc_admin_audit_log: "/admin/audit",
  dc_quest_log: "/me/xp-ledger",
  dc_birthday_wishes: "/birthdays/wishes",
  dc_fruit_photos: "/quests/health",
  dc_blood_photos: "/quests/health",
};
export class PortalRepository {
  readonly client: GuildApiClient;
  constructor(client: GuildApiClient) {
    this.client = client;
  }
  private resource(collection: string) {
    const value = resources[collection];
    if (!value) throw new GuildApiError(400, { code: "unsupported_resource" });
    return value;
  }
  async list<T = GuildRecord>(
    collection: string,
    options: Options = {},
  ): Promise<Result<T[]>> {
    try {
      const items: GuildRecord[] = [];
      const query = new URLSearchParams();
      if (collection === "dc_fruit_photos" || collection === "dc_blood_photos")
        query.set("kind", collection === "dc_fruit_photos" ? "fruit" : "blood");
      for (const [key, value] of Object.entries(options.where ?? {}))
        query.set(key === "profile_id" ? "member_id" : key, value);
      if (options.sort && this.resource(collection) !== "/public/achievements")
        query.set(
          "sort",
          options.sort
            .split(",")
            .map((field) =>
              field.replace(/^(\-?)(created|updated)$/, "$1$2_at"),
            )
            .join(","),
        );
      const requested = options.limit ?? 100;
      if (!Number.isFinite(requested) || requested < 1)
        throw new GuildApiError(400, { code: "invalid_limit" });
      const limit = Math.min(Math.floor(requested), 100);
      for (let offset = 0; offset < 10000; offset += limit) {
        query.set("limit", String(limit));
        query.set("offset", String(offset));
        const result = await this.client.send<{ items: GuildRecord[] }>(
          this.resource(collection) + "?" + query.toString(),
        );
        if (!Array.isArray(result.items))
          throw new GuildApiError(502, { code: "invalid_contract" });
        items.push(...result.items.map(normalizeGuildRecord));
        if (
          result.items.length < limit ||
          (options.limit && items.length >= options.limit)
        )
          return {
            data: items.slice(0, options.limit ?? items.length) as T[],
            error: null,
          };
      }
      throw new GuildApiError(502, { code: "pagination_limit" });
    } catch (error) {
      return { data: [], error: backendError(error) };
    }
  }
  async membersPage<T = GuildRecord>(
    page: number,
    perPage: number,
    search = "",
  ): Promise<
    Result<{ items: T[]; page: number; totalPages: number; totalItems: number }>
  > {
    try {
      const result = await this.client.send<{
        items: GuildRecord[];
        totalItems: number;
      }>(
        `/members?limit=${perPage}&offset=${(page - 1) * perPage}&search=${encodeURIComponent(search)}`,
      );
      return {
        data: {
          items: result.items.map(normalizeGuildRecord) as T[],
          page,
          totalItems: result.totalItems,
          totalPages: Math.ceil(result.totalItems / perPage),
        },
        error: null,
      };
    } catch (error) {
      return {
        data: { items: [], page, totalPages: 0, totalItems: 0 },
        error: backendError(error),
      };
    }
  }
  async one<T = GuildRecord>(
    collection: string,
    where: Record<string, string>,
  ): Promise<Result<T | null>> {
    try {
      const key = where.id ?? where.slug;
      if (key) {
        const row = await this.client.send<GuildRecord>(
          this.resource(collection) + "/" + encodeURIComponent(key),
        );
        return { data: normalizeGuildRecord(row) as T, error: null };
      }
      const result = await this.list<T>(collection, { where, limit: 1 });
      return { data: result.data[0] ?? null, error: result.error };
    } catch (error) {
      return {
        data: null,
        error:
          error instanceof GuildApiError && error.status === 404
            ? null
            : backendError(error),
      };
    }
  }
  async save(
    collection: string,
    values: Record<string, unknown>,
    id?: string | null,
  ): Promise<Result<GuildRecord | null>> {
    try {
      const body = { ...values };
      if ("profile_id" in body) {
        body.member_id = body.profile_id;
        delete body.profile_id;
      }
      const images: Record<string, { field: string; purpose: string }> = {
        dc_profiles: { field: "avatar", purpose: "avatar" },
        dc_entries: { field: "photo", purpose: "top5" },
        dc_achievements: { field: "image", purpose: "achievement" },
        dc_films: { field: "poster", purpose: "film" },
      };
      const image = images[collection];
      if (image && Object.hasOwn(body, image.field)) {
        const value = body[image.field];
        if (value instanceof File) {
          const form = new FormData();
          form.set("purpose", image.purpose);
          form.set("file", value);
          const uploaded = await this.client.send<{ id: string }>(
            "/files/upload",
            { method: "POST", body: form },
          );
          body[image.field + "_file_id"] = uploaded.id;
        } else if (value === null) body[image.field + "_file_id"] = null;
        else throw new GuildApiError(400, { code: "invalid_upload" });
        delete body[image.field];
      }
      let resource = this.resource(collection);
      if (
        collection === "dc_profiles" &&
        id === this.client.profile?.id &&
        !("role" in body) &&
        !("status" in body)
      ) {
        resource = "/me/profile";
        id = null;
      }
      const row = await this.client.send<GuildRecord>(
        resource + (id ? "/" + encodeURIComponent(id) : ""),
        { method: id || resource === "/me/profile" ? "PATCH" : "POST", body },
      );
      return { data: normalizeGuildRecord(row), error: null };
    } catch (error) {
      return { data: null, error: backendError(error) };
    }
  }
  async upsert(
    collection: string,
    where: Record<string, string>,
    values: Record<string, unknown>,
  ) {
    const existing = await this.one(collection, where);
    if (existing.error) return existing;
    return this.save(collection, values, existing.data?.id);
  }
  async remove(collection: string, id: string): Promise<Result<boolean>> {
    try {
      await this.client.send(
        this.resource(collection) + "/" + encodeURIComponent(id),
        { method: "DELETE" },
      );
      return { data: true, error: null };
    } catch (error) {
      return { data: false, error: backendError(error) };
    }
  }
}
