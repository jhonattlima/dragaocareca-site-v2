import type PocketBase from 'pocketbase';
import { ClientResponseError, type RecordModel } from 'pocketbase';
import { backendError, normalizeRecord } from '../lib/pocketbase';

type Options = { sort?: string; limit?: number; where?: Record<string, string>; fields?: string };
type ErrorInfo = ReturnType<typeof backendError>;
type Result<T> = { data: T; error: ErrorInfo | null };

export class PortalRepository {
  constructor(public readonly client: PocketBase) {}
  filter(where: Record<string, string> = {}) {
    const clauses = Object.keys(where).map((key, i) => `${key} = {:v${i}}`);
    const parameters = Object.fromEntries(Object.values(where).map((value, i) => [`v${i}`, value]));
    return this.client.filter(clauses.join(' && '), parameters);
  }
  async list<T = RecordModel>(collection: string, options: Options = {}): Promise<Result<T[]>> {
    try {
      const query = { sort: options.sort, fields: options.fields, filter: this.filter(options.where) };
      const records = options.limit ? (await this.client.collection(collection).getList(1, options.limit, query)).items : await this.client.collection(collection).getFullList(query);
      return { data: records.map(row => normalizeRecord(row, collection)) as T[], error: null };
    } catch (error) { return { data: [], error: backendError(error) }; }
  }
  async membersPage<T = RecordModel>(page: number, perPage: number, search = ''): Promise<Result<{ items: T[]; page: number; totalPages: number; totalItems: number }>> {
    try {
      const filter = search ? this.client.filter('display_name ~ {:query} || character_name ~ {:query}', { query: search }) : '';
      const result = await this.client.collection('dc_members_public').getList(page, perPage, { sort: 'display_name', filter });
      return { data: { items: result.items.map(row => normalizeRecord(row, 'dc_members_public')) as T[], page: result.page, totalPages: result.totalPages, totalItems: result.totalItems }, error: null };
    } catch (error) { return { data: { items: [], page, totalPages: 0, totalItems: 0 }, error: backendError(error) }; }
  }
  async one<T = RecordModel>(collection: string, where: Record<string, string>): Promise<Result<T | null>> {
    try { return { data: normalizeRecord(await this.client.collection(collection).getFirstListItem(this.filter(where)), collection) as T, error: null }; }
    catch (error) { return { data: null, error: error instanceof ClientResponseError && error.status === 404 ? null : backendError(error) }; }
  }
  async save(collection: string, values: Record<string, unknown>, id?: string | null): Promise<Result<RecordModel | null>> {
    try {
      const row = id ? await this.client.collection(collection).update(id, values) : await this.client.collection(collection).create(values);
      return { data: normalizeRecord(row, collection), error: null };
    } catch (error) { return { data: null, error: backendError(error) }; }
  }
  async upsert(collection: string, where: Record<string, string>, values: Record<string, unknown>) {
    const existing = await this.one(collection, where);
    if (existing.error) return existing;
    return this.save(collection, values, existing.data?.id);
  }
  async remove(collection: string, id: string): Promise<Result<boolean>> {
    try { return { data: await this.client.collection(collection).delete(id), error: null }; }
    catch (error) { return { data: false, error: backendError(error) }; }
  }
}
