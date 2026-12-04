import type {APIRoute} from 'astro';
import {finishOidc} from '../../../portal/oidc';
export const GET:APIRoute=context=>finishOidc(context,'telegram');
