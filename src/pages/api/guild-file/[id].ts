import type {APIRoute} from 'astro';
import {memberFile} from '../../../portal/files';
export const GET:APIRoute=context=>memberFile(context,context.params.id??'');
