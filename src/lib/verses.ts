export type VerseTheme = 'sabedoria' | 'perseveranca' | 'conquista' | 'descanso' | 'coragem' | 'fe'

export interface Verse {
  ref: string
  text: string
  theme: VerseTheme
}

const VERSES: Verse[] = [
  // sabedoria
  { ref: 'Provérbios 2:6', text: 'Pois o Senhor dá a sabedoria; da sua boca procedem o conhecimento e o entendimento.', theme: 'sabedoria' },
  { ref: 'Provérbios 3:5-6', text: 'Confie no Senhor de todo o seu coração e não se apoie em seu próprio entendimento; reconheça o Senhor em todos os seus caminhos, e ele endireitará as suas veredas.', theme: 'sabedoria' },
  { ref: 'Tiago 1:5', text: 'Se algum de vocês tem falta de sabedoria, peça-a a Deus, que a todos dá livremente, e ela lhe será dada.', theme: 'sabedoria' },
  { ref: 'Salmos 119:105', text: 'A tua palavra é lâmpada que ilumina os meus passos e luz que clareia o meu caminho.', theme: 'sabedoria' },
  { ref: 'Provérbios 4:7', text: 'O princípio da sabedoria é: adquire a sabedoria; sim, com tudo o que possuis, adquire o entendimento.', theme: 'sabedoria' },
  { ref: 'Colossenses 3:23', text: 'Tudo o que fizerem, façam de todo o coração, como para o Senhor, e não para os homens.', theme: 'sabedoria' },
  { ref: 'Provérbios 16:3', text: 'Consagre ao Senhor tudo o que você faz, e os seus planos serão bem-sucedidos.', theme: 'sabedoria' },
  { ref: 'Provérbios 1:7', text: 'O temor do Senhor é o princípio do conhecimento, mas os insensatos desprezam a sabedoria e a disciplina.', theme: 'sabedoria' },
  { ref: 'Eclesiastes 7:12', text: 'A sabedoria é uma proteção, como o dinheiro é uma proteção, mas a vantagem do conhecimento é esta: a sabedoria preserva a vida de quem a possui.', theme: 'sabedoria' },
  { ref: 'Provérbios 9:10', text: 'O temor do Senhor é o princípio da sabedoria, e o conhecimento do Santo é entendimento.', theme: 'sabedoria' },
  { ref: 'Provérbios 18:15', text: 'O coração do entendido adquire o conhecimento, e o ouvido dos sábios busca a ciência.', theme: 'sabedoria' },
  { ref: 'Daniel 1:17', text: 'A esses quatro jovens Deus deu conhecimento e inteligência em toda cultura e sabedoria.', theme: 'sabedoria' },
  { ref: 'Provérbios 24:5', text: 'O sábio é poderoso, e o homem de conhecimento fortalece o seu vigor.', theme: 'sabedoria' },
  { ref: 'Provérbios 2:10-11', text: 'Pois a sabedoria entrará em seu coração, e o conhecimento será agradável à sua alma. O bom senso a protegerá e o entendimento a guardará.', theme: 'sabedoria' },
  { ref: 'Salmos 32:8', text: 'Eu o instruirei e o ensinarei no caminho que você deve seguir; eu o aconselharei e cuidarei de você.', theme: 'sabedoria' },
  { ref: 'Isaías 28:29', text: 'Também isso vem do Senhor dos Exércitos, maravilhoso em conselho e grande em sabedoria.', theme: 'sabedoria' },
  { ref: 'Provérbios 3:13', text: 'Como é feliz o homem que acha a sabedoria, o homem que obtém entendimento.', theme: 'sabedoria' },
  { ref: 'Salmos 90:12', text: 'Ensina-nos a contar os nossos dias, para que alcancemos coração sábio.', theme: 'sabedoria' },
  { ref: 'Provérbios 19:8', text: 'Quem adquire sabedoria ama a própria vida; quem acalenta o entendimento prospera.', theme: 'sabedoria' },
  { ref: 'Provérbios 22:29', text: 'Você já observou um homem habilidoso em seu trabalho? Será promovido ao serviço real; não trabalhará para gente obscura.', theme: 'sabedoria' },
  { ref: 'Salmos 37:5', text: 'Entregue o seu caminho ao Senhor; confie nele, e ele agirá.', theme: 'sabedoria' },
  { ref: 'Provérbios 15:14', text: 'O coração entendido busca o conhecimento, mas a boca dos insensatos alimenta-se de insensatez.', theme: 'sabedoria' },
  { ref: 'Efésios 5:15-16', text: 'Tenham cuidado com a maneira como vocês vivem; que não seja como insensatos, mas como sábios, aproveitando ao máximo cada oportunidade.', theme: 'sabedoria' },
  { ref: '2 Timóteo 2:15', text: 'Procure apresentar-se a Deus aprovado, como obreiro que não tem do que se envergonhar e que maneja corretamente a palavra da verdade.', theme: 'sabedoria' },
  { ref: 'Provérbios 13:20', text: 'Quem anda com sábios será sábio, mas o companheiro dos insensatos sofrerá.', theme: 'sabedoria' },

  // perseveranca
  { ref: 'Gálatas 6:9', text: 'Não nos cansemos de fazer o bem, pois no tempo próprio colheremos, se não desanimarmos.', theme: 'perseveranca' },
  { ref: 'Hebreus 12:1', text: 'Corramos com perseverança a corrida que nos é proposta, tendo os olhos fitos em Jesus.', theme: 'perseveranca' },
  { ref: 'Romanos 5:3-4', text: 'Também nos gloriamos nas tribulações, porque sabemos que a tribulação produz perseverança; a perseverança, um caráter aprovado; e o caráter aprovado, esperança.', theme: 'perseveranca' },
  { ref: 'Filipenses 4:13', text: 'Tudo posso naquele que me fortalece.', theme: 'perseveranca' },
  { ref: 'Tiago 1:12', text: 'Feliz o homem que persevera na provação, porque depois de aprovado receberá a coroa da vida que Deus prometeu aos que o amam.', theme: 'perseveranca' },
  { ref: 'Isaías 40:29', text: 'Ele dá forças ao cansado e aumenta o poder do fraco.', theme: 'perseveranca' },
  { ref: '1 Coríntios 15:58', text: 'Portanto, meus amados irmãos, sejam firmes e constantes, sempre abundantes na obra do Senhor, sabendo que o seu trabalho no Senhor não é em vão.', theme: 'perseveranca' },
  { ref: 'Hebreus 10:36', text: 'Vocês precisam perseverar, para que, depois de fazerem a vontade de Deus, recebam o que ele prometeu.', theme: 'perseveranca' },
  { ref: 'Romanos 8:28', text: 'Sabemos que todas as coisas cooperam para o bem daqueles que amam a Deus.', theme: 'perseveranca' },
  { ref: 'Salmos 27:14', text: 'Espere no Senhor. Seja forte! Coragem! Espere no Senhor.', theme: 'perseveranca' },
  { ref: 'Tiago 1:2-4', text: 'Considerem motivo de grande alegria o fato de passarem por diversas provações, pois a prova da fé produz perseverança.', theme: 'perseveranca' },
  { ref: '2 Coríntios 4:16-17', text: 'Por isso não desanimamos. Embora exteriormente estejamos a nos desgastar, interiormente estamos sendo renovados dia após dia.', theme: 'perseveranca' },
  { ref: 'Filipenses 3:14', text: 'Prossigo para o alvo, para o prêmio da soberana vocação de Deus em Cristo Jesus.', theme: 'perseveranca' },
  { ref: 'Salmos 37:7', text: 'Descanse no Senhor e espere nele; não se irrite por causa dos que prosperam em seus caminhos.', theme: 'perseveranca' },
  { ref: 'Lamentações 3:22-23', text: 'As misericórdias do Senhor são a causa de não sermos consumidos; as suas misericórdias não têm fim. Renovam-se cada manhã; grande é a tua fidelidade.', theme: 'perseveranca' },
  { ref: 'Josué 1:9', text: 'Não fui eu que lhe ordenei? Seja forte e corajoso! Não se apavore, nem se desanime, pois o Senhor, o seu Deus, estará com você por onde você andar.', theme: 'perseveranca' },
  { ref: 'Salmos 121:1-2', text: 'Elevo os meus olhos para os montes e pergunto: de onde me vem o socorro? O meu socorro vem do Senhor, que fez os céus e a terra.', theme: 'perseveranca' },
  { ref: 'Mateus 7:7', text: 'Peçam, e lhes será dado; busquem, e encontrarão; batam, e a porta lhes será aberta.', theme: 'perseveranca' },
  { ref: 'Romanos 12:12', text: 'Alegrem-se na esperança, sejam pacientes na tribulação, perseverem na oração.', theme: 'perseveranca' },
  { ref: 'Salmos 46:1', text: 'Deus é o nosso refúgio e a nossa fortaleza, socorro bem presente nas tribulações.', theme: 'perseveranca' },
  { ref: 'Habacuque 3:19', text: 'O Senhor Soberano é a minha força; ele faz os meus pés como os da corça e me capacita a andar sobre as alturas.', theme: 'perseveranca' },
  { ref: '2 Tessalonicenses 3:13', text: 'Quanto a vocês, irmãos, nunca se cansem de fazer o bem.', theme: 'perseveranca' },
  { ref: 'Salmos 34:17-18', text: 'Os justos clamam, e o Senhor os ouve; livra-os de todas as suas angústias. Perto está o Senhor dos que têm o coração quebrantado.', theme: 'perseveranca' },
  { ref: 'Miqueias 7:7', text: 'Quanto a mim, esperarei no Senhor; espero no Deus da minha salvação. O meu Deus me ouvirá.', theme: 'perseveranca' },
  { ref: 'Filipenses 1:6', text: 'Estou convicto de que aquele que começou boa obra em vocês vai completá-la até o dia de Cristo Jesus.', theme: 'perseveranca' },

  // conquista
  { ref: 'Isaías 40:31', text: 'Os que esperam no Senhor renovam as suas forças. Voam alto como águias; correm e não ficam exaustos, caminham e não se cansam.', theme: 'conquista' },
  { ref: '1 Coríntios 15:57', text: 'Graças a Deus, que nos dá a vitória por meio de nosso Senhor Jesus Cristo!', theme: 'conquista' },
  { ref: '2 Timóteo 4:7', text: 'Combati o bom combate, terminei a corrida, guardei a fé.', theme: 'conquista' },
  { ref: 'Deuteronômio 28:6', text: 'Você será abençoado quando entrar e abençoado quando sair.', theme: 'conquista' },
  { ref: 'Salmos 20:4', text: 'Que ele lhe conceda o desejo do seu coração e faça bem-sucedidos todos os seus planos.', theme: 'conquista' },
  { ref: 'Romanos 8:37', text: 'Em todas estas coisas somos mais que vencedores, por meio daquele que nos amou.', theme: 'conquista' },
  { ref: 'Filipenses 4:19', text: 'O meu Deus suprirá todas as necessidades de vocês, de acordo com as suas gloriosas riquezas em Cristo Jesus.', theme: 'conquista' },
  { ref: 'Deuteronômio 31:8', text: 'O Senhor vai adiante de você e estará com você; nunca o deixará, nunca o abandonará. Não tenha medo, nem desanime.', theme: 'conquista' },
  { ref: 'Jeremias 29:11', text: 'Eu sei os planos que tenho para vocês, diz o Senhor, planos de fazê-los prosperar e não de causar dano, planos de dar a vocês esperança e futuro.', theme: 'conquista' },
  { ref: 'Salmos 118:24', text: 'Este é o dia que o Senhor fez; regozijemo-nos e alegremo-nos nele.', theme: 'conquista' },
  { ref: 'Números 6:24-26', text: 'O Senhor o abençoe e o guarde; o Senhor faça resplandecer o seu rosto sobre você e lhe conceda graça; o Senhor volte para você o seu rosto e lhe dê paz.', theme: 'conquista' },
  { ref: 'Salmos 1:1-3', text: 'Como é feliz aquele que não segue o conselho dos ímpios. Pelo contrário, sua satisfação está na lei do Senhor, e nessa lei medita dia e noite. É como árvore plantada à beira de águas correntes: dá fruto no tempo certo.', theme: 'conquista' },
  { ref: 'Josué 1:8', text: 'Medite nele dia e noite, para que você cumpra fielmente tudo o que nele está escrito. Só então os seus caminhos prosperarão e você será bem-sucedido.', theme: 'conquista' },
  { ref: '3 João 1:2', text: 'Amado, desejo que tudo lhe vá bem e que você tenha saúde, assim como a sua alma vai bem.', theme: 'conquista' },
  { ref: 'Salmos 37:4', text: 'Deleite-se no Senhor, e ele atenderá aos desejos do seu coração.', theme: 'conquista' },
  { ref: 'Provérbios 16:9', text: 'O coração do homem faz planos, mas a resposta certa dos lábios vem do Senhor.', theme: 'conquista' },
  { ref: 'Salmos 126:5', text: 'Aqueles que semeiam com lágrimas, com cantos de alegria colherão.', theme: 'conquista' },
  { ref: 'Isaías 60:1', text: 'Levante-se, brilhe, pois chegou a sua luz, e a glória do Senhor nasce sobre você.', theme: 'conquista' },
  { ref: '1 Samuel 17:47', text: 'Todos os que estão aqui saberão que o Senhor não depende de espada nem de lança para salvar. Pois a batalha é do Senhor.', theme: 'conquista' },
  { ref: 'Efésios 3:20', text: 'Àquele que é capaz de fazer infinitamente mais do que tudo o que pedimos ou pensamos, de acordo com o seu poder que atua em nós.', theme: 'conquista' },

  // descanso
  { ref: 'Mateus 11:28', text: 'Venham a mim, todos os que estão cansados e sobrecarregados, e eu lhes darei descanso.', theme: 'descanso' },
  { ref: 'Salmos 4:8', text: 'Em paz me deito e logo adormeço, pois só tu, Senhor, me fazes viver em segurança.', theme: 'descanso' },
  { ref: 'Salmos 127:2', text: 'É inútil levantar cedo e dormir tarde, pois ele concede o sono àqueles a quem ama.', theme: 'descanso' },
  { ref: 'Isaías 30:15', text: 'Na quietude e na confiança está a força de vocês.', theme: 'descanso' },
  { ref: 'Salmos 23:1-3', text: 'O Senhor é o meu pastor; nada me faltará. Em verdes pastagens me faz repousar e me conduz a águas tranquilas; restaura-me o vigor.', theme: 'descanso' },
  { ref: 'Filipenses 4:6-7', text: 'Não andem ansiosos por coisa alguma, mas em tudo, pela oração e súplicas, apresentem seus pedidos a Deus. E a paz de Deus guardará o coração e a mente de vocês.', theme: 'descanso' },
  { ref: 'Mateus 11:29', text: 'Tomem sobre vocês o meu jugo e aprendam de mim, pois sou manso e humilde de coração, e vocês encontrarão descanso para as suas almas.', theme: 'descanso' },
  { ref: 'Salmos 91:1-2', text: 'Aquele que habita no abrigo do Altíssimo e descansa à sombra do Todo-poderoso pode dizer ao Senhor: Tu és o meu refúgio e a minha fortaleza.', theme: 'descanso' },
  { ref: 'Isaías 41:10', text: 'Não tema, pois estou com você; não se desespere, pois sou o seu Deus. Eu o fortalecerei e o ajudarei.', theme: 'descanso' },
  { ref: 'Salmos 55:22', text: 'Lance sobre o Senhor o seu fardo, e ele o susterá; jamais permitirá que o justo caia.', theme: 'descanso' },
  { ref: 'João 14:27', text: 'Deixo-lhes a paz; a minha paz lhes dou. Não a dou como o mundo a dá. Não se perturbem os seus corações, nem tenham medo.', theme: 'descanso' },
  { ref: '2 Coríntios 12:9', text: 'A minha graça é suficiente para você, pois o meu poder se aperfeiçoa na fraqueza.', theme: 'descanso' },
  { ref: 'Salmos 62:1', text: 'Somente em Deus a minha alma descansa; dele vem a minha salvação.', theme: 'descanso' },
  { ref: 'Salmos 116:7', text: 'Volte ao seu descanso, ó minha alma, pois o Senhor tem sido bom para você.', theme: 'descanso' },
  { ref: 'Hebreus 4:9-10', text: 'Portanto, resta um descanso sabático para o povo de Deus. Pois todo aquele que entra no descanso de Deus também descansa das suas obras.', theme: 'descanso' },
  { ref: 'Salmos 3:5', text: 'Deito-me e pego no sono; acordo, porque o Senhor me sustenta.', theme: 'descanso' },
  { ref: 'Provérbios 3:24', text: 'Quando se deitar, não terá medo; ao se deitar, o seu sono será tranquilo.', theme: 'descanso' },
  { ref: 'Salmos 94:19', text: 'Quando em mim se multiplicaram as inquietações, as tuas consolações alegraram a minha alma.', theme: 'descanso' },
  { ref: 'Mateus 6:34', text: 'Não se preocupem com o amanhã, pois o amanhã trará as suas próprias preocupações. Basta a cada dia o seu próprio mal.', theme: 'descanso' },
  { ref: '1 Pedro 5:7', text: 'Lancem sobre ele toda a sua ansiedade, porque ele tem cuidado de vocês.', theme: 'descanso' },

  // coragem
  { ref: 'Deuteronômio 31:6', text: 'Sejam fortes e corajosos. Não tenham medo nem fiquem apavorados, pois o Senhor, o seu Deus, vai com vocês; nunca os deixará, nunca os abandonará.', theme: 'coragem' },
  { ref: '2 Timóteo 1:7', text: 'Pois Deus não nos deu espírito de covardia, mas de poder, de amor e de equilíbrio.', theme: 'coragem' },
  { ref: 'Salmos 31:24', text: 'Sejam fortes e corajosos, todos vocês que esperam no Senhor.', theme: 'coragem' },
  { ref: 'Salmos 56:3-4', text: 'Quando estou com medo, em ti confio. Em Deus, cuja palavra eu louvo, em Deus eu confio e não tenho medo.', theme: 'coragem' },
  { ref: 'Isaías 43:1-2', text: 'Não tema, pois eu o resgatei; eu o chamei pelo nome; você é meu. Quando você atravessar as águas, eu estarei com você.', theme: 'coragem' },
  { ref: 'João 16:33', text: 'Eu lhes disse essas coisas para que em mim vocês tenham paz. Neste mundo vocês terão aflições; contudo, tenham ânimo! Eu venci o mundo.', theme: 'coragem' },
  { ref: 'Salmos 27:1', text: 'O Senhor é a minha luz e a minha salvação; de quem terei medo? O Senhor é a fortaleza da minha vida; a quem temerei?', theme: 'coragem' },
  { ref: 'Isaías 54:17', text: 'Nenhuma arma forjada contra você prevalecerá.', theme: 'coragem' },
  { ref: 'Efésios 6:10', text: 'Quanto ao mais, fortaleçam-se no Senhor e no seu forte poder.', theme: 'coragem' },
  { ref: 'Salmos 138:3', text: 'No dia em que clamei, tu me respondeste; alentaste a força da minha alma.', theme: 'coragem' },
  { ref: 'Marcos 11:24', text: 'Tudo o que vocês pedirem em oração, creiam que já o receberam, e assim lhes sucederá.', theme: 'coragem' },
  { ref: 'Salmos 18:32-33', text: 'É Deus quem me reveste de força e torna perfeito o meu caminho. Ele torna os meus pés como os da corça e me firma nas alturas.', theme: 'coragem' },
  { ref: '1 Crônicas 28:20', text: 'Seja forte e corajoso e mãos à obra! Não tenha medo nem se desanime, pois o Senhor Deus, o meu Deus, está com você.', theme: 'coragem' },
  { ref: 'Salmos 29:11', text: 'O Senhor dá força ao seu povo; o Senhor abençoa o seu povo com paz.', theme: 'coragem' },
  { ref: 'Zacarias 4:6', text: 'Não por força nem por poder, mas pelo meu Espírito, diz o Senhor dos Exércitos.', theme: 'coragem' },

  // fe
  { ref: 'Hebreus 11:1', text: 'Ora, a fé é a certeza daquilo que esperamos e a prova das coisas que não vemos.', theme: 'fe' },
  { ref: 'Salmos 23:4', text: 'Mesmo quando eu andar por um vale de trevas e morte, não temerei perigo algum, pois tu estás comigo.', theme: 'fe' },
  { ref: 'Provérbios 3:3-4', text: 'Que o amor e a fidelidade jamais o abandonem; prenda-os ao redor do seu pescoço, escreva-os na tábua do seu coração.', theme: 'fe' },
  { ref: 'Salmos 46:10', text: 'Aquietem-se e saibam que eu sou Deus.', theme: 'fe' },
  { ref: 'Marcos 9:23', text: 'Tudo é possível àquele que crê.', theme: 'fe' },
  { ref: 'Romanos 15:13', text: 'Que o Deus da esperança os encha de toda alegria e paz por crerem nele, para que transbordem de esperança pelo poder do Espírito Santo.', theme: 'fe' },
  { ref: 'Salmos 34:8', text: 'Provem e vejam como o Senhor é bom. Como é feliz o homem que nele se refugia!', theme: 'fe' },
  { ref: 'Hebreus 11:6', text: 'Sem fé é impossível agradar a Deus, pois quem dele se aproxima precisa crer que ele existe e que recompensa aqueles que o buscam.', theme: 'fe' },
  { ref: '2 Coríntios 5:7', text: 'Pois vivemos por fé, e não pelo que vemos.', theme: 'fe' },
  { ref: 'Salmos 145:18', text: 'O Senhor está perto de todos os que o invocam, de todos os que o invocam com sinceridade.', theme: 'fe' },
  { ref: 'Mateus 17:20', text: 'Se vocês tiverem fé do tamanho de um grão de mostarda, dirão a este monte: Vá daqui para lá, e ele irá.', theme: 'fe' },
  { ref: 'Isaías 26:3', text: 'Tu conservarás em perfeita paz aquele cujo propósito é firme, porque ele confia em ti.', theme: 'fe' },
  { ref: 'Salmos 62:8', text: 'Confie nele em todo tempo, ó povo; derramem diante dele o coração. Deus é o nosso refúgio.', theme: 'fe' },
  { ref: 'Naum 1:7', text: 'O Senhor é bom, um refúgio em tempos de angústia. Ele cuida dos que nele confiam.', theme: 'fe' },
  { ref: 'Salmos 103:1-2', text: 'Bendiga o Senhor, ó minha alma! Bendiga o Senhor, ó minha alma, e não esqueça nenhum dos seus benefícios.', theme: 'fe' },
]

function dayOfYear(iso: string): number {
  const d = new Date(iso + 'T12:00:00')
  const start = new Date(d.getFullYear(), 0, 0)
  return Math.floor((d.getTime() - start.getTime()) / 86_400_000)
}

export function verseOfDay(dateISO: string): Verse {
  const idx = dayOfYear(dateISO) % VERSES.length
  return VERSES[idx]
}

export function verseByTheme(theme: VerseTheme, dateISO: string): Verse {
  const themed = VERSES.filter(v => v.theme === theme)
  if (themed.length === 0) return verseOfDay(dateISO)
  const idx = dayOfYear(dateISO) % themed.length
  return themed[idx]
}

export function formatVerse(v: Verse): string {
  return `"${v.text}" — ${v.ref}`
}
