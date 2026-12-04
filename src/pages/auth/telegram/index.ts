import type {APIRoute} from 'astro';
import {startOidc} from '../../../portal/oidc';
export const POST:APIRoute=context=>startOidc(context,'telegram');
