import { randomBytes } from 'node:crypto';
import { isTavernMaster } from '../../../portal/tavern-master';
import { isCharacterId } from '../../../../taverna/shared/characters.ts';
import type { APIRoute } from 'astro';
import { contextSession } from '../../../portal/server';
import { sameOrigin, validRating, safeImage, normalizePhone, validAbilities, hasContactEmail } from '../../../portal/domain';
import { ALIGNMENTS, EMBLEMS, ABILITY_KINDS } from '../../../lib/sheet';
// What the member sees in error messages instead of the form field names.
const LABELS: Record<string, string> = { display_name: 'o nome público', character_name: 'o nome do personagem', species: 'a espécie', class_name: 'a classe', bio: 'a história', alignment: 'a tendência', emblem: 'o brasão', attribute: 'o atributo', avatar_url: 'o endereço da imagem', especie_name: 'o nome da habilidade de espécie', especie_effect: 'o efeito da habilidade de espécie', classe_name: 'o nome da habilidade de classe', classe_effect: 'o efeito da habilidade de classe', especial_name: 'o nome da habilidade especial', especial_effect: 'o efeito da habilidade especial', especial_limit: 'o preço da habilidade especial', comment: 'o comentário', email: 'o e-mail', phone: 'o celular', slug: 'o endereço do perfil' };
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } });
export const POST: APIRoute = async context => {
  if (!sameOrigin(context.request)) return response({ error: 'Origem inválida.' }, 403);
  const { db, profile } = await contextSession(context);
  if (!db) return response({ error: 'O acesso de membros ainda não está disponível.' }, 503);
  if (!profile || profile.status !== 'active') return response({ error: 'Entre com uma conta ativa para continuar.' }, 401);
  let form: FormData;
  try { form = await context.request.formData(); } catch { return response({ error: 'Formulário inválido.' }, 400); }
  const text = (name: string, max: number, required = false) => {
    const value = String(form.get(name) ?? '').trim();
    if ((required && !value) || value.length > max) throw new Error(required && !value ? `Preencha ${LABELS[name] ?? name}.` : `${(LABELS[name] ?? name).replace(/^./, c => c.toUpperCase())} passou do limite de ${max} caracteres.`);
    return value;
  };
  const uuid = (name: string, optional = false) => { const value = text(name, 15, !optional); if (value && !/^[a-z0-9]{15}$/.test(value)) throw new Error('Identificador inválido.'); return value || null; };
  const image = (name: string) => { const value = text(name,1000); if (value && !safeImage(value)) throw new Error('Use uma URL HTTPS válida para a imagem.'); return value; };
  const upload = (name: string): Record<string, File> => { const file = form.get(name); if (!(file instanceof File) || !file.size) return {}; if (file.size > 2 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Use uma imagem JPEG, PNG ou WebP de até 2 MB.'); return { [name]: file }; };
  const date = (name: string, optional = false) => { const value = text(name,10,!optional); if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || new Date(`${value}T00:00:00Z`).toISOString().slice(0,10)!==value)) throw new Error('Data inválida.'); return value || null; };
  const slug = () => { const value = text('slug',80,true); if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(value)) throw new Error('O slug deve conter letras minúsculas, números e hífens.'); return value; };
  const finish = (error: { message?: string; code?: string } | null, redirect?: string) => error ? response({ error: error.code === '23505' ? 'Esse cadastro já existe. Edite o registro existente.' : 'Não foi possível salvar. Confira os dados e suas permissões.' },400) : response({ ok:true, redirect });
  // Saves that the admin follows to the record's own page answer with its id.
  const saved = (result: { data: { id?: string } | null; error: { message?: string; code?: string } | null }) => result.error ? finish(result.error) : response({ ok: true, id: result.data?.id ?? null });
  try {
    const action = context.params.action;
    if (action === 'profile') {
      const alignment = text('alignment',30), emblem = text('emblem',20), avatar = upload('avatar');
      if (alignment && !ALIGNMENTS.some(item => item.key === alignment)) throw new Error('Tendência inválida.');
      if (emblem && !EMBLEMS.some(item => item.key === emblem)) throw new Error('Brasão inválido.');
      const values: Record<string, unknown> = { display_name: text('display_name',80,true), character_name: text('character_name',80), avatar_url: image('avatar_url'), bio: text('bio',600), species: text('species',40), class_name: text('class_name',40), alignment, emblem, ...avatar };
      const newEmail = form.has('email') && !hasContactEmail(profile.email, profile.contact_email) && !profile.account_linked ? text('email',254).toLowerCase() : '';
      if (newEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) throw new Error('E-mail inválido.');
      if (form.get('use_character_portrait')) {if(!profile.portrait_default?.startsWith('/guild/portraits/'))throw new Error('Sua arte padrão ainda não está disponível.');Object.assign(values,{avatar:null,avatar_url:profile.portrait_default});}
      else if (form.get('remove_avatar') && !avatar.avatar) Object.assign(values, { avatar: null, avatar_url: '' });
      // Attribute and abilities are the sheet's mechanics: locked once the team seals it.
      if (!profile.sheet_sealed) {
        const attribute = text('attribute',1);
        if (attribute) { if (!['2','3','4','5'].includes(attribute)) throw new Error('O atributo vai de 2 a 5.'); values.attribute = Number(attribute); }
        if (form.has('especie_name')) {
          const abilities = validAbilities(ABILITY_KINDS.map(({ kind }) => ({ kind, name: text(`${kind}_name`,40), effect: text(`${kind}_effect`,480), focus: text(`${kind}_focus`,10), limit: kind === 'especial' ? text('especial_limit',160) : '' })).filter(item => item.name));
          if (!abilities) throw new Error('A habilidade especial precisa de um preço: descreva a limitação dela.');
          values.abilities = abilities;
        }
      }
      const { error } = await db.save('dc_profiles', values, profile.id);
      if (error) return finish(error);
      if (newEmail) {
        try { await db.client.send('/api/dc/profile/contact-email', { method: 'POST', body: { email: newEmail } }); }
        catch { return response({ error: 'A ficha foi salva, mas não foi possível acrescentar o e-mail. Confira se ele já está em uso e tente novamente.' }, 400); }
      }
      return finish(null,'/membros/ficha');
    }
    if (action === 'review') {
      if (!['guilder','admin'].includes(profile.role)) return response({ error:'Somente Guilders podem avaliar.' },403);
      const filmId = uuid('film_id'), rating = Number(text('rating',4,true));
      if (!validRating(rating)) return response({ error:'A nota deve estar entre 0 e 10, em passos de 0,5.' },400);
      const { data: film } = await db.one('dc_films', { id: filmId! });
      if (!film) return response({ error:'Filme não encontrado.' },404);
      const { error } = await db.upsert('dc_film_reviews', { film_id: filmId!, profile_id: profile.id }, { film_id: filmId, profile_id: profile.id, rating, comment: text('comment',2000) });
      return finish(error,`/filmaocareca/filme/${film.slug}`);
    }
    if (profile.role !== 'admin') return response({ error:'Acesso exclusivo da administração.' },403);
    if (action === 'member') {
      const id = uuid('id',true), role=text('role',20,true), status=text('status',20,true);
      if (!['pending','teleouvinte','guilder','admin'].includes(role) || !['active','blocked'].includes(status)) throw new Error('Papel ou status inválido.');
      if (id===profile.id && (role!=='admin' || status!=='active')) throw new Error('Outro administrador deve alterar seu acesso.');
      const rawPhone=text('phone',24), phone=normalizePhone(rawPhone); if (rawPhone && !phone) throw new Error('Celular inválido. Use +55, 0DD ou DDD e número, como (11) 91234-5678.');
      const level=Number(text('level',2)||'0'); if (!Number.isInteger(level) || level<0 || level>20) throw new Error('O nível vai de 0 a 20.');
      const prior=Number(text('support_months_prior',4)||'0'); if (!Number.isInteger(prior) || prior<0 || prior>1200) throw new Error('O tempo anterior deve ser de 0 a 1200 meses.');
      if(form.has('tavern_character') && !isTavernMaster(profile))return response({error:'Só o Mestre pode vincular personagens.'},403);
      const character=text('tavern_character',30);
      if(character && !isCharacterId(character))throw new Error('Personagem inválido.');
      if(character){const existing=await db.one('dc_profiles',{tavern_character:character});if(existing.error)throw new Error('Não foi possível conferir o vínculo.');if(existing.data && existing.data.id!==id)throw new Error('Este personagem já está vinculado a outra conta.');}
      const values={...(form.has('tavern_character')?{tavern_character:character}:{}),phone,display_name:text('display_name',80,true),slug:slug(),role,status,level,support_months_prior:prior,sheet_sealed:form.get('sheet_sealed')==='on',is_host:form.get('is_host')==='on'};
      // The login email is set once, at pre-registration. PocketBase hides it from admins and only lets its
      // superuser change it, so updates leave it alone.
      if (id) return saved(await db.save('dc_profiles', values, id));
      const email=text('email',254).toLowerCase(); if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('E-mail inválido.');
      const password = randomBytes(32).toString('hex');
      const storedEmail = email || `${randomBytes(12).toString('hex')}@noemail.invalid`;
      return saved(await db.save('dc_profiles', { ...values, email: storedEmail, password, passwordConfirm: password }));
    }
    if (action === 'support') {
      const id=uuid('id',true),profileId=uuid('profile_id'),start=date('start_date'),end=date('end_date',true);
      if (end && start && end<start) throw new Error('O fim deve ser igual ou posterior ao início.');
      const values={profile_id:profileId,start_date:start,end_date:end,notes:text('notes',600)};
      return finish((await db.save('dc_support_periods', values, id)).error);
    }
    if (action === 'support-remove') return finish((await db.remove('dc_support_periods', uuid('id')!)).error);
    if (action === 'achievement') {
      const id=uuid('id',true),rarity=text('rarity',20,true);
      if (!['Comum','Incomum','Raro','Épico','Lendário'].includes(rarity)) throw new Error('Raridade inválida.');
      const values={name:text('name',100,true),description:text('description',600),image_url:image('image_url'),rarity,active:form.get('active')==='on', ...upload('image')};
      return saved(await db.save('dc_achievements', values, id));
    }
    if (action === 'award') return finish((await db.save('dc_profile_achievements', {profile_id:uuid('profile_id'),achievement_id:uuid('achievement_id'),awarded_at:date('awarded_at'),awarded_by:profile.id,notes:text('notes',600)})).error);
    if (action === 'award-remove') return finish((await db.remove('dc_profile_achievements', uuid('id')!)).error);
    if (action === 'film') {
      const id=uuid('id',true),year=Number(text('year',4,true));
      if (!Number.isInteger(year) || year<1888 || year>2200) throw new Error('Ano inválido.');
      const runtime=Number(text('runtime',3)||0), tmdbId=Number(text('tmdb_id',10)||0);
      if (!Number.isInteger(runtime) || runtime<0 || runtime>600) throw new Error('Duração inválida: use minutos, de 0 a 600.');
      if (!Number.isInteger(tmdbId) || tmdbId<0) throw new Error('O código do TMDB é um número.');
      const values={title:text('title',150,true),slug:slug(),year,synopsis:text('synopsis',2000),poster_url:image('poster_url'),runtime,tmdb_id:tmdbId, ...upload('poster')};
      return saved(await db.save('dc_films', values, id));
    }
    if (action === 'film-session') {
      const status=text('status',20,true); if (!['proximo','em_andamento','encerrado'].includes(status)) throw new Error('Status inválido.');
      return finish((await db.upsert('dc_film_sessions', { film_id: uuid('film_id')! }, { film_id:uuid('film_id'), selected_by:uuid('selected_by',true) ?? '', watch_deadline:date('watch_deadline'), discussion_date:date('discussion_date',true) ?? '', pitch:text('pitch',800), status })).error);
    }
    if (action === 'review-remove') return finish((await db.remove('dc_film_reviews', uuid('id')!)).error);
    return response({error:'Ação desconhecida.'},404);
  } catch (error) { return response({error:error instanceof Error ? error.message : 'Dados inválidos.'},400); }
};
