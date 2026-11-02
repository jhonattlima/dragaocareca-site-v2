import {RADIO_GEOMETRY} from './radio-geometry.ts';
import type { MapDefinition, Thing } from './map.ts';
type Secret={name:string;area:Thing['area'];lines:string[]};
export const CURIOSITIES:Record<string,Record<string,Secret>>={
  hall:{
    "tapete":{"name": "Tapete do hall", "area": {"x": 23, "y": 15, "w": 2, "h": 2}, "lines": ["Você levantou a ponta. Achou um d4. Seus pés agradeceram.", "Embaixo do tapete: poeira e um segredo mal varrido.", "Achou uma moeda. Era de chocolate derretido.", "Um mapa secreto! Não, é uma mancha de café.", "Achou a dignidade perdida na última sessão. Bem amassada.", "Uma meia solitária. A outra está numa missão paralela."]},

    "escada":{"name": "Escada — em breve", "area": {"x": 30, "y": 8, "w": 6, "h": 3}, "lines": ["Dizem que lá em cima o mestre guarda os críticos.", "Teoria: é um spa de dragões. O vapor ainda não confirmou.", "Talvez seja o depósito de missões que ninguém terminou.", "Você ouviu passos. Ou foi o orçamento fugindo?", "Em breve, em tempo de elfo, pode demorar.", "Aposto numa sala secreta dentro de outra sala secreta."]},

    "recepcao":{"name": "Bancada de recepção", "area": {"x": 12, "y": 10, "w": 10, "h": 2}, "lines": ["Senha número 1d20. Aguarde ser chamado.", "Você procurou atendimento e encontrou uma campainha sem funcionário.", "A ficha de entrada pergunta se você trouxe lanche.", "Aviso: não alimentar os aventureiros depois da meia-noite.", "O livro de visitas tem uma assinatura feita com a testa.", "A recepção aceita elogios, encomendas e desculpas esfarrapadas."]},

  },
  taverna:{
    "barril-taverna":{"name": "Barril da taverna", "area": {"x": 31.5, "y": 26, "w": 5.5, "h": 3}, "lines": ["Você abriu a torneira. Saiu uma decisão duvidosa.", "Reserva especial: ficou guardado até alguém lembrar dele.", "O barril está cheio. Seu autocontrole, nem tanto.", "Você ouviu um eco. Deve ser a sede respondendo.", "O rótulo diz artesanal. A receita diz improviso.", "Uma dose concede coragem. A segunda remove o filtro."]},

    lareira:{name:'Lareira',area:{x:27,y:9,w:7,h:3},lines:['Aiai, queimei a mão. Teste de sabedoria reprovado.','Está quente. O dragão terceirizou o serviço.','Aqui se aquece o aventureiro e se assa a desculpa.','Você tentou conversar com o fogo. Ele crepitou uma resposta.','Um lugar perfeito para descongelar uma decisão ruim.','Tem cinza no inventário. Mais um item sem utilidade.']},
    bancada:{name:'Balcão da taverna',area:{x:12,y:9,w:10,h:2},lines:['O fiado exige carisma 30.','Atrás do balcão há um chefe de fase: a conta.','O taberneiro poliu este canto mais do que sua ficha.','Você pediu uma informação. Veio com gelo.','Aqui, uma rodada é bebida. Na mesa, é sua vez.','O balcão tem mais histórias que o bardo. E menos exageros.']},
    caneca:{name:'Caneca suspeita',area:{x:23,y:19,w:3,h:2},lines:['Acho que está na hora de parar de beber.','A caneca está vazia. Claramente uma armadilha.','Você ganhou +1 de coragem e -2 de coordenação.','A espuma parece um dragão. Ou já é a terceira?','A caneca olhou de volta. Hora de água.','Você brindou com a própria sombra. Ela pagou a rodada.']},
    mesa:{name:'Mesa de jantar',area:{x:16,y:21,w:3,h:2},lines:['Esta mesa suporta tudo, menos mais uma teoria do grupo.','Há uma marca de dado. A mesa também tomou crítico.','Você procurou tesouro e encontrou uma migalha épica.','A vela fez mais progresso que a missão principal.','Aqui alguém disse: só mais cinco minutinhos.','O tampo conhece segredos que nem o mestre sabe.']},
  },
  cinema:{
    'cortina-esquerda':{name:'Atrás da cortina esquerda',area:{x:13.2,y:4.8,w:1.8,h:3.2},lines:['Você procurou um segredo e encontrou um ator esperando a deixa.','Atrás da cortina: poeira em edição de colecionador.','Há um balde de pipoca. O fundo é uma cena pós-créditos.','Um bilhete diz: não puxar. Sua curiosidade ganhou iniciativa.','Você espiou a costura. O orçamento do cinema tem limites.','Encontrou o vilão do filme: um chiclete grudado na parede.']},
    'cortina-direita':{name:'Atrás da cortina direita',area:{x:33,y:4.8,w:1.8,h:3.2},lines:['Você achou o controle remoto. Sem pilhas. Reviravolta cruel.','Tem alguém narrando suas ações. Era só o eco.','Uma aranha está assistindo ao filme pela oitava vez.','Aqui o suspense é descobrir quem vai lavar a cortina.','Você encontrou um ingresso de 300 anos atrás. Sessão das seis.','A cortina balançou dramaticamente. Finalmente alguém com atuação convincente.']},
  },
  cozinha:{
    "pia":{"name":"Pia da cozinha","area":{"x":20,"y":10,"w":7,"h":2},"lines":["Você lavou as mãos. A missão de lavar a louça continua pendente.","Uma colher caiu no ralo. Lá começa a próxima masmorra.","A torneira pingou três vezes. Parece uma mensagem do mestre.","Você procurou uma esponja e encontrou um ecossistema.","A água está fria. Galdrim nega envolvimento.","Você tentou conjurar lavar louça. Faltou componente: vontade."]},
    "armario":{"name":"Armário da cozinha","area":{"x":29,"y":10,"w":6,"h":2},"lines":["Há potes dentro de potes. O tesouro deve estar no último.","O pote diz açúcar. O cheiro diz que alguém mentiu.","Você encontrou a tampa que estava sumida. O pote agora sumiu.","Um biscoito resistiu ao tempo. À sua investigação, nem tanto.","Você abriu com cuidado. Nunca se sabe quando um armário é um mímico.","O queijo está bem guardado. A chave parece ter sido comida."]},
    "bancada-central":{"name":"Bancada central","area":{"x":19,"y":15,"w":10,"h":5},"lines":["Você encontrou uma receita secreta: pedir comida pronta.","A bancada está limpa. Suspeito. Muito suspeito.","Debaixo da tábua havia uma migalha. Tesouro de porte minúsculo.","Você organizou os legumes por iniciativa. A cenoura começa.","Alguém escreveu não comer aqui. Deve ser uma sugestão.","A bancada passou no teste de resistência. Seu pão, não."]},
    faca:{name:'Faca da cozinha',area:{x:22,y:19,w:5,h:2},lines:['É uma faca +1 em cortar cebola.','Você perdeu uma lágrima. A cebola ganhou a iniciativa.','Cuidado: o verdadeiro chefão usa avental.','Essa lâmina já derrotou vinte cenouras.','O corte é crítico. A receita continua questionável.','Você embainhou a faca numa batata. Improviso aprovado.']},
    barril:{name:'Barril',area:{x:13,y:23,w:2,h:3},lines:['Você bateu no barril. Ele respondeu: toc, toc.','Não há anão escondido aqui. Hoje.','O rótulo diz reserva especial. A poeira confirma.','Cheira a hidromel e decisões discutíveis.','Não role este barril para a escada. O mestre implora.','Um barril sem fundo resolveria muita coisa nesta Guilda.']},
    fogao:{name:'Fogão',area:{x:14,y:10,w:6,h:2},lines:['Receita do dia: improviso com uma pitada de pânico.','O caldeirão borbulhou. Ninguém assumiu a autoria.','Está cheirando bem. Falta descobrir o que era.','A sopa recupera vida e conta histórias.','Você mexeu no molho. Ele pediu descanso curto.','Não é uma poção. Foi só o almoço que deu errado.']},
  },
  jogos:{
    piano:{name:'Piano',area:{x:10,y:10,w:9,h:4},lines:['Plim, plim, PLOM. Essa última nota foi dano psíquico.','Você tocou uma marcha épica. O piano pediu uma marcha a ré.','As teclas pretas também têm direito a um descanso longo.','Saiu uma música de elevador. Falta inventarem o elevador.','O piano está afinado. O problema veio com os dedos.','Você tocou de ouvido. Agora a orelha está doendo.']},
    viola:{name:'Violão',area:{x:34,y:18,w:4,h:5},lines:['Bleim, bleim, bleim. A afinação fugiu da Guilda.','Você tocou três notas. Duas pediram desculpas.','O instrumento pediu um bardo responsável.','Saiu um acorde tão triste que o dado virou 1.','Você dedilhou um sucesso. De outra dimensão.','Plim! A gorjeta foi um silêncio constrangedor.']},
  },
  banhos:{
    "planta":{"name": "Planta da sala de banho", "area": {"x": 33, "y": 25, "w": 4, "h": 3}, "lines": ["A planta está hidratada. Você só toma hidromel.", "Você contou um segredo. Ela prometeu não criar raízes no assunto.", "As folhas parecem felizes. Nunca enfrentaram um chefe final.", "Regar com poção de cura conta como jardinagem avançada?", "A planta pediu luz. Você ofereceu uma ideia ruim.", "Você procurou tesouro no vaso e encontrou responsabilidade."]},

    "trocador":{"name": "Trocador de roupa", "area": {"x": 32, "y": 13, "w": 5, "h": 3}, "lines": ["Você entrou de armadura e saiu com autoestima.", "O biombo não concede bônus de furtividade.", "A etiqueta diz tamanho único. O meio-gigante discorda.", "Você achou um cabide +1 de organização.", "O biombo protege a privacidade. Das fofocas, não garante.", "Você quase equipou a toalha como capa lendária."]},

    banheira:{name:'Banheira',area:{x:13,y:12,w:8,h:2},lines:['Aqui saem a poeira da missão e metade da dignidade.','A água está ótima. A privacidade rolou 1.','Você encontrou um patinho. Ele parece ser o mestre.','A espuma escondeu um d4. Cuidado ao sentar.','Não use bola de fogo para esquentar a água. De novo.','Banho longo concede resistência a conversas.']},
    espelho:{name:'Espelho da pia',area:{x:22,y:11,w:4,h:3},lines:['O espelho confirma: falta um descanso longo.','Carisma está ótimo. O cabelo está em combate.','Você fez pose. O reflexo demorou para acompanhar.','Você procurou um herói. Encontrou alguém precisando de café.','O reflexo não quis revelar seus pontos de vida.','A olheira ganhou proficiência em furtividade.']},
  },
  enfermaria:{
    "cama-direita":{"name": "Cama da enfermaria", "area": {"x": 17.5, "y": 12, "w": 6, "h": 3}, "lines": ["Este colchão tem mais pontos de vida que você.", "Dormir recupera energia e bagunça o cabelo.", "O lençol está limpo. A consciência, cada um sabe.", "Um dos carneirinhos pediu para entrar na Guilda.", "Parece uma armadilha de conforto.", "Prescrição: um cochilo e menos decisões baseadas em carisma."]},

    "cama-esquerda":{"name": "Cama da enfermaria", "area": {"x": 11, "y": 12, "w": 6, "h": 3}, "lines": ["Você deitou cinco minutos. A missão envelheceu três anos.", "Descanso longo disponível. Ronco incluso.", "O travesseiro absorve dano psíquico de reunião.", "Achou um biscoito no lençol. Teste de coragem?", "A cama rangeu em anão. Deve ser antiga.", "Prescrição: repouso e parar de abraçar armadilhas."]},

    pocoes:{name:'Armário de poções',area:{x:29,y:10,w:6,h:2},lines:['Agite antes de usar. Fuja depois, se necessário.','A poção azul diz: não misturar com decisões ruins.','O rótulo sumiu. Agora é teste de coragem.','Cheiro de ervas, cura e um pouquinho de desespero.','Você leu bula. Ganhou experiência em letras miúdas.','A poção de paciência ainda não ficou pronta.']},
  },
  jardim:{
    "placa-leste":{"name": "Placa — em breve", "area": {"x": 33, "y": 4.8, "w": 4, "h": 1.2}, "lines": ["Dizem que haverá um portal para um descanso de verdade.", "O pedreiro virou NPC de outra campanha.", "Pode ser uma biblioteca. Torcemos por uma padaria.", "Você bateu. Responderam: só na próxima atualização.", "Talvez guardem aqui as pontas soltas da história.", "A placa promete em breve. O calendário fingiu que não ouviu."]},

    "placa-oeste":{"name": "Placa — em breve", "area": {"x": 10, "y": 4.8, "w": 4, "h": 1.2}, "lines": ["Teoria: uma piscina de dados.", "A placa não revela nada. Excelente teste de mistério.", "Talvez seja uma estufa de mimics vegetarianos.", "Você espiou pela fresta. Ela espiou de volta.", "Em breve: onde deixaremos mais coisas para depois.", "Um boato diz que é o banheiro secreto do mestre."]},

    "arvore":{"name": "Árvore curiosa", "area": {"x": 8.4, "y": 23, "w": 3, "h": 2}, "lines": ["Você abraçou a árvore. Ela pareceu considerar retribuir.", "O tronco tem iniciais. Alguém namorou em élfico.", "Um esquilo cobrou pedágio em castanhas.", "Conselho da árvore: fshhhh. Era o vento.", "O buraco no tronco parece uma vaga de inventário.", "Cresceu ouvindo nossas histórias. Está torta de rir."]},

    fonte:{name:'Fonte central',area:{x:19,y:12,w:10,h:8},lines:['Você fez um pedido. A fonte pediu orçamento.','Uma moeda caiu. O tesouro do grupo perdeu 1 PO.','A água respondeu: glub. Sabedoria milenar.','Aqui o drama da Guilda vira som ambiente.','O desejo foi recebido. Prazo: 1d100 dias úteis.','Você viu seu reflexo e decidiu não investigar o fundo.']},
  },
};
export function withCuriosities(maps:Record<string,MapDefinition>):Record<string,MapDefinition>{
  return Object.fromEntries(Object.entries(maps).map(([id,map])=>{
    const radioX=map.painting?Math.floor(map.painting.x+map.painting.w*.90):42;
    const grid=map.grid.map(row=>[...row]);
    // Solid table footprint, clear of doorways; approach the radio from its left.
    if(id==='taverna')for(let y=15;y<=19;y++)for(let x=radioX-1;x<=radioX+1;x++)if(grid[y]?.[x]!==undefined)grid[y][x]='#';
    const furniture=id==='taverna'?[...map.furniture??[],{id:'taverna-radio-mesinha',src:'/taverna/radio/radio-mesinha-v2.webp',x:radioX+1,y:19,w:6*RADIO_GEOMETRY.bounds.w/RADIO_GEOMETRY.bounds.h,h:6,depth:19*32,...RADIO_GEOMETRY,thingId:'radio-da-taverna'}]:map.furniture;
    return [id,{...map,furniture,grid:id==='taverna'?grid.map(row=>row.join('')):map.grid,things:[...map.things??[],...(id==='taverna'?[{id:'radio-da-taverna',kind:'radio' as const,name:'Rádio da taverna',area:{x:radioX-1,y:13,w:3,h:6}}]:[]),...Object.entries(CURIOSITIES[id]??{}).map(([key,item])=>({id:`curiosidade-${id}-${key}`,kind:'ambiente' as const,name:item.name,area:item.area}))]}];
  }));
}
export function curiosityLine(id:string,random=Math.random){
  for(const [map,items] of Object.entries(CURIOSITIES))for(const [key,item]of Object.entries(items))
    if(id===`curiosidade-${map}-${key}`)return item.lines[Math.min(item.lines.length-1,Math.floor(random()*item.lines.length))];
  return '';
}
export const inThing=(thing:Thing,x:number,y:number,pad=0)=>x>=thing.area.x-pad&&x<=thing.area.x+thing.area.w+pad&&y>=thing.area.y-pad&&y<=thing.area.y+thing.area.h+pad;

export function nearbyCuriosity(map:Pick<MapDefinition,'things'>,x:number,y:number){
 return map.things?.filter(t=>t.kind==='ambiente'&&inThing(t,x,y,.75)).sort((a,b)=>{
  const distance=(t:Thing)=>Math.hypot(Math.max(t.area.x-x,0,x-t.area.x-t.area.w),Math.max(t.area.y-y,0,y-t.area.y-t.area.h));
  return distance(a)-distance(b)||a.area.w*a.area.h-b.area.w*b.area.h;
 })[0]??null;
}
