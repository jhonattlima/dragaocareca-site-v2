import type { APIRoute } from 'astro';
import { contextSession } from '../../../portal/server';
import { sameOrigin, validRating, safeImage } from '../../../portal/domain';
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
    if ((required && !value) || value.length > max) throw new Error(`Confira o campo ${name}.`);
    return value;
  };
  const uuid = (name: string, optional = false) => { const value = text(name, 36, !optional); if (value && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new Error('Identificador inválido.'); return value || null; };
  const image = (name: string) => { const value = text(name,1000); if (value && !safeImage(value)) throw new Error('Use uma URL HTTPS válida para a imagem.'); return value; };
  const date = (name: string, optional = false) => { const value = text(name,10,!optional); if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || new Date(`${value}T00:00:00Z`).toISOString().slice(0,10)!==value)) throw new Error('Data inválida.'); return value || null; };
  const slug = () => { const value = text('slug',80,true); if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(value)) throw new Error('O slug deve conter letras minúsculas, números e hífens.'); return value; };
  const finish = (error: { message?: string; code?: string } | null, redirect = '/admin/portal') => error ? response({ error: error.code === '23505' ? 'Esse cadastro já existe. Edite o registro existente.' : 'Não foi possível salvar. Confira os dados e suas permissões.' },400) : response({ ok:true, redirect });
  try {
    const action = context.params.action;
    if (action === 'profile') {
      const { error } = await db.rpc('dc_update_my_profile',{ p_display_name:text('display_name',80,true),p_character_name:text('character_name',80),p_avatar_url:image('avatar_url'),p_bio:text('bio',600) });
      return finish(error,'/perfil');
    }
    if (action === 'review') {
      if (!['guilder','admin'].includes(profile.role)) return response({ error:'Somente Guilders podem avaliar.' },403);
      const filmId = uuid('film_id'), rating = Number(text('rating',4,true));
      if (!validRating(rating)) return response({ error:'A nota deve estar entre 0 e 5, em passos de 0,5.' },400);
      const { data: film } = await db.from('dc_films').select('slug').eq('id',filmId).maybeSingle();
      if (!film) return response({ error:'Filme não encontrado.' },404);
      const { error } = await db.from('dc_film_reviews').upsert({film_id:filmId,profile_id:profile.id,rating,comment:text('comment',2000)},{onConflict:'film_id,profile_id'});
      return finish(error,`/filmaocareca/filme/${film.slug}`);
    }
    if (profile.role !== 'admin') return response({ error:'Acesso exclusivo da administração.' },403);
    if (action === 'member') {
      const id = uuid('id',true), role=text('role',20,true), status=text('status',20,true);
      if (!['pending','teleouvinte','guilder','admin'].includes(role) || !['active','blocked'].includes(status)) throw new Error('Papel ou status inválido.');
      if (id===profile.id && (role!=='admin' || status!=='active')) throw new Error('Outro administrador deve alterar seu acesso.');
      const email=text('email',254,true).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('E-mail inválido.');
      const values={email,display_name:text('display_name',80,true),slug:slug(),role,status};
      if (id) {
        // Changing the login email of an associated account is intentionally not supported.
        const existing=await db.from('dc_profiles').select('email,auth_user_id').eq('id',id).single();
        if (existing.error || (existing.data.auth_user_id && email!==existing.data.email)) throw new Error('O e-mail de uma conta já associada não pode ser alterado.');
        return finish((await db.from('dc_profiles').update(values).eq('id',id)).error);
      }
      return finish((await db.from('dc_profiles').insert(values)).error);
    }
    if (action === 'support') {
      const id=uuid('id',true),profileId=uuid('profile_id'),start=date('start_date'),end=date('end_date',true);
      if (end && start && end<start) throw new Error('O fim deve ser igual ou posterior ao início.');
      const values={profile_id:profileId,start_date:start,end_date:end,notes:text('notes',600)};
      return finish((id ? await db.from('dc_support_periods').update(values).eq('id',id) : await db.from('dc_support_periods').insert(values)).error);
    }
    if (action === 'support-remove') return finish((await db.from('dc_support_periods').delete().eq('id',uuid('id'))).error);
    if (action === 'achievement') {
      const id=uuid('id',true),rarity=text('rarity',20,true);
      if (!['Comum','Incomum','Raro','Épico','Lendário'].includes(rarity)) throw new Error('Raridade inválida.');
      const values={name:text('name',100,true),description:text('description',600),image_url:image('image_url'),rarity,active:form.get('active')==='on'};
      return finish((id ? await db.from('dc_achievements').update(values).eq('id',id) : await db.from('dc_achievements').insert(values)).error);
    }
    if (action === 'award') return finish((await db.from('dc_profile_achievements').insert({profile_id:uuid('profile_id'),achievement_id:uuid('achievement_id'),awarded_at:date('awarded_at'),awarded_by:profile.id,notes:text('notes',600)})).error);
    if (action === 'award-remove') return finish((await db.from('dc_profile_achievements').delete().eq('id',uuid('id'))).error);
    if (action === 'film') {
      const id=uuid('id',true),year=Number(text('year',4,true));
      if (!Number.isInteger(year) || year<1888 || year>2200) throw new Error('Ano inválido.');
      const values={title:text('title',150,true),slug:slug(),year,synopsis:text('synopsis',2000),poster_url:image('poster_url')};
      return finish((id ? await db.from('dc_films').update(values).eq('id',id) : await db.from('dc_films').insert(values)).error);
    }
    if (action === 'film-session') {
      const status=text('status',20,true); if (!['proximo','em_andamento','encerrado'].includes(status)) throw new Error('Status inválido.');
      return finish((await db.from('dc_film_sessions').upsert({film_id:uuid('film_id'),selected_by:uuid('selected_by',true),watch_deadline:date('watch_deadline'),discussion_date:date('discussion_date',true),status},{onConflict:'film_id'})).error);
    }
    if (action === 'review-remove') return finish((await db.from('dc_film_reviews').delete().eq('id',uuid('id'))).error);
    return response({error:'Ação desconhecida.'},404);
  } catch (error) { return response({error:error instanceof Error ? error.message : 'Dados inválidos.'},400); }
};
