// Portuguese text for the Season 6 IBS package names. Gift and coin variants share their benefits.
const armorTicket = (piece: string, tier: number) =>
  `Troque com David por ${piece} do ${tier}º conjunto Lucky da sua classe. A peça exige nível ${tier === 1 ? 1 : 150}.`;
const resetFruit = (attribute: string) =>
  `Devolve pontos investidos em ${attribute} para você redistribuí-los entre os atributos.`;
const kundun = 'Solte a caixa no chão para sortear a recompensa. Pode sair equipamento Excellent, joia ou Zen.';
const exchangeKey = (box: string) =>
  `Combine a chave com uma ${box} selada no Chaos Goblin para obter uma caixa que pode ser aberta.`;

const descriptions: Readonly<Record<string, string>> = {
  'Pet Panda': 'Ao equipar, você ganha 50% de experiência extra e +50 de defesa. O panda recolhe o Zen próximo.',
  'Pet Skeleton': 'Recolhe Zen e concede +30% de experiência, +20% de dano físico, mágico e de maldição e +10 de velocidade de ataque. O anel Skeleton acrescenta mais 30% de experiência.',
  'Pet Unicorn': 'Recolhe Zen, aumenta em 50% o Zen obtido e concede +50 de defesa. Requer nível 28.',
  'Demon': 'Aumenta o dano físico, mágico e de maldição em 40% e a velocidade de ataque em 10.',
  'Spirit of Guardian': 'Reduz em 30% o dano recebido e aumenta a vida máxima em 50.',
  'Panda Ring': 'Transforma você em panda, aumenta o Zen obtido em 50% e concede +30 de dano físico, mágico e de maldição.',
  'Skeleton Transformation Ring': 'Transforma você em esqueleto e concede +40 de dano físico, mágico e de maldição. Com o Pet Skeleton equipado, concede mais 30% de experiência.',
  'Wizard Ring': 'Aumenta o dano físico e mágico em 10% e a velocidade de ataque em 10.',
  'Critical Ring of Wizard': 'Aumenta o dano físico e mágico em 15% e a velocidade de ataque em 10.',
  'Sapphire Ring': 'Regenera 3% de vida e aumenta a mana máxima em 4%.',
  'Ruby Ring': 'Regenera 3% de vida e aumenta a vida máxima em 4%.',
  'Topaz Ring': 'Regenera 3% de vida e aumenta o Zen obtido em 30%.',
  'Amethyst Ring': 'Regenera 3% de vida e reduz o dano recebido em 4%.',
  'Ruby Necklace': 'Regenera 3% de vida e acrescenta 10% à chance de dano Excellent.',
  'Emerald Necklace': 'Regenera 3% de vida e concede +7 de velocidade de ataque.',
  'Sapphire Necklace': 'Regenera 3% de vida. A cada monstro derrotado, recupera mana igual ao seu nível dividido por 8.',
  "Little Warrior's Cloak": 'Capa de Rage Fighter. Acelera o deslocamento, concede +15 de defesa, aumenta o dano em 20% e absorve 20% do dano recebido.',
  'Small Wings of Disaster': 'Asas de Summoner. Aceleram o deslocamento, concedem +10 de defesa, aumentam o dano em 12% e absorvem 12% do dano recebido.',
  'Small Wings of Fairy': 'Asas de Elf. Aceleram o deslocamento, concedem +10 de defesa, aumentam o dano em 12% e absorvem 12% do dano recebido.',
  'Small Wings of Heaven': 'Asas de Dark Wizard. Aceleram o deslocamento, concedem +10 de defesa, aumentam o dano em 12% e absorvem 12% do dano recebido.',
  'Small Wings of Satan': 'Asas de Dark Knight e Magic Gladiator. Aceleram o deslocamento, concedem +20 de defesa, aumentam o dano em 12% e absorvem 12% do dano recebido.',
  'Magic Backpack': 'Adiciona 32 espaços ao inventário do personagem (8 × 4). A expansão é aplicada ao retirar a mochila do depósito da loja.',
  'Vault Expansion Certificate': 'Desbloqueia uma extensão de 8 × 15 espaços no baú da conta.',
  'Talisman of Luck': 'Aumenta a chance de sucesso de uma combinação no Chaos Goblin. Cada unidade usada acrescenta 1 ponto percentual.',
  'Talisman of Luck 10%': 'Acrescenta 10 pontos percentuais à chance de sucesso de uma combinação no Chaos Goblin.',
  'Talisman of Resurrection': 'Leve no inventário para renascer uma vez no local da morte. Não funciona em eventos com ponto de retorno próprio, duelos ou guerras de guilda.',
  'Talisman of Mobility': 'No primeiro uso, marca sua posição. Use de novo para voltar ao ponto marcado. Não funciona em minijogos ou duelos.',
  'Reset Fruit Strength': resetFruit('Força'),
  'Reset Fruit Quickness': resetFruit('Agilidade'),
  'Reset Fruit Health': resetFruit('Vitalidade'),
  'Reset Fruit Energy': resetFruit('Energia'),
  'Reset Fruit Control': resetFruit('Comando'),
  'Rage Fighter Character Card': 'Desbloqueia a criação de personagens Rage Fighter nesta conta.',
  'Summoner Character Card': 'Desbloqueia a criação de personagens Summoner nesta conta.',
  'Devil Square Ticket': 'Permite entrar no evento Devil Square.',
  'Blood Castle Ticket': 'Permite entrar no evento Blood Castle.',
  'Illusion Temple Ticket': 'Permite entrar no evento Illusion Temple.',
  'Kalima Ticket': 'Abre um portal de entrada para Kalima.',
  'Elite Healing Potion': 'Recupera imediatamente 100% da vida máxima.',
  'Elite Mana Potion': 'Recupera imediatamente 100% da mana máxima.',
  'Elite SD Potion': 'Recupera 65% do escudo máximo (SD).',
  'Silver Key': exchangeKey('Silver Box'),
  'Gold Key': exchangeKey('Golden Box'),
  '1st Lucky Armor Ticket': armorTicket('uma armadura', 1),
  '1st Lucky Pants Ticket': armorTicket('uma calça', 1),
  '1st Lucky Helm Ticket': armorTicket('um elmo', 1),
  '1st Lucky Gloves Ticket': armorTicket('um par de luvas', 1),
  '1st Lucky Boots Ticket': armorTicket('um par de botas', 1),
  '2nd Lucky Armor Ticket': armorTicket('uma armadura', 2),
  '2nd Lucky Pants Ticket': armorTicket('uma calça', 2),
  '2nd Lucky Helm Ticket': armorTicket('um elmo', 2),
  '2nd Lucky Gloves Ticket': armorTicket('um par de luvas', 2),
  '2nd Lucky Boots Ticket': armorTicket('um par de botas', 2),
  'Bundle of Jewel of Soul (30)': 'Pacote com 30 Jewels of Soul. Separe as joias para melhorar o nível de equipamentos.',
  'Bundle of Jewel of Bless (30)': 'Pacote com 30 Jewels of Bless. Separe as joias para melhorar o nível de equipamentos até +6.',
  'Jewel of Chaos Bundle (10)': 'Pacote com 10 Jewels of Chaos para usar em combinações no Chaos Goblin.',
  'Jewel of Life Bundle (10)': 'Pacote com 10 Jewels of Life para adicionar ou melhorar uma opção adicional de equipamento.',
  'Bundle of Jewel of Harmony (10)': 'Pacote com 10 Jewels of Harmony para adicionar uma opção Harmony a armas e armaduras.',
  'Box of Kundun +1': kundun,
  'Box of kundun +2': kundun,
  'Box of kundun +3': kundun,
  'Box of kundun +4': kundun,
  'Box of kundun +5': kundun,
  'Cherry Blossom Petal': 'Concede +40 de dano físico e mágico por 30 minutos. Use apenas um bônus Cherry Blossom por vez.',
  'Cherry Blossom Rice Cake': 'Aumenta a vida máxima em 700 por 30 minutos. Use apenas um bônus Cherry Blossom por vez.',
  'Cherry Blossom Wine': 'Aumenta a mana máxima em 700 por 30 minutos. Use apenas um bônus Cherry Blossom por vez.',
};

export function portuguesePackageDescription(name: string): string | undefined {
  const key = name.replace(/^\[GP\]/, '').replace(/^\[(.*)\]$/, '$1').trim();
  return Object.hasOwn(descriptions, key) ? descriptions[key] : undefined;
}
