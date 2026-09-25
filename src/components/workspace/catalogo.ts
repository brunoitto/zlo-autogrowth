// Sugestões do cadastro de veículos: marcas da tabela FIPE com os modelos
// mais comuns no Brasil.
// Só autocompleta: o campo continua aceitando qualquer texto.
export const catalogo: Record<string, string[]> = {
  'Agrale': ['Marruá'],
  'Alfa Romeo': ['145', '147', '155', '156', '164', '166', 'Giulia', 'Stelvio', 'Tonale'],
  'Aston Martin': ['DB11', 'DB12', 'DBX', 'Vantage'],
  'Audi': ['A1', 'A3', 'A3 Sedan', 'A4', 'A5', 'A6', 'A7', 'A8', 'e-tron', 'e-tron GT', 'Q2', 'Q3', 'Q4 e-tron', 'Q5', 'Q7', 'Q8', 'Q8 e-tron', 'R8', 'RS3', 'RS4', 'RS5', 'RS6', 'RS Q3', 'RS Q8', 'S3', 'TT'],
  'BMW': ['116i', '118i', '120i', '125i', '130i', '218i', '220i', '320i', '328i', '330e', '330i', '420i', '430i', '520i', '530e', '530i', '540i', '740i', 'i3', 'i4', 'i5', 'i7', 'iX', 'iX1', 'iX3', 'M2', 'M3', 'M4', 'M5', 'M8', 'X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7', 'XM', 'Z4'],
  'BYD': ['Dolphin', 'Dolphin Mini', 'Dolphin Plus', 'e2', 'Han', 'King', 'Seal', 'Seal U', 'Shark', 'Song Plus', 'Song Pro', 'Sealion 7', 'Tan', 'Yuan Plus', 'Yuan Pro'],
  'Cadillac': ['CTS', 'Escalade', 'SRX'],
  'Caoa Changan': ['CS35 Plus', 'CS75 Plus', 'Uni-T'],
  'Caoa Chery': ['Arrizo 5', 'Arrizo 6', 'Arrizo 6 Pro', 'Celer', 'Face', 'iCar', 'QQ', 'Tiggo 2', 'Tiggo 3X', 'Tiggo 4', 'Tiggo 5X', 'Tiggo 7', 'Tiggo 8'],
  'Chevrolet': ['Agile', 'Astra', 'Blazer', 'Blazer EV', 'Bolt', 'Camaro', 'Captiva', 'Celta', 'Chevette', 'Classic', 'Cobalt', 'Corsa', 'Corsa Sedan', 'Cruze', 'Cruze Sport6', 'D20', 'Equinox', 'Kadett', 'Meriva', 'Monza', 'Montana', 'Omega', 'Onix', 'Onix Plus', 'Opala', 'Prisma', 'S10', 'Silverado', 'Sonic', 'Spark EV', 'Spin', 'Tracker', 'Trailblazer', 'Vectra', 'Zafira'],
  'Chrysler': ['300C', 'Caravan', 'Grand Caravan', 'PT Cruiser', 'Town & Country'],
  'Citroën': ['Aircross', 'Basalt', 'Berlingo', 'C3', 'C3 Aircross', 'C3 Picasso', 'C4', 'C4 Cactus', 'C4 Lounge', 'C4 Pallas', 'C4 Picasso', 'C5', 'DS3', 'DS4', 'DS5', 'Jumper', 'Jumpy', 'Xsara', 'Xsara Picasso'],
  'Daewoo': ['Espero', 'Lanos', 'Leganza', 'Nubira', 'Tico'],
  'Denza': ['D9'],
  'DFSK': ['C30', 'Glory 580'],
  'Dodge': ['Challenger', 'Charger', 'Dakota', 'Durango', 'Journey', 'Ram'],
  'Effa': ['M100', 'Plutus', 'V21', 'V22', 'V25'],
  'Ferrari': ['296 GTB', '488', '812', 'California', 'F8', 'Portofino', 'Purosangue', 'Roma', 'SF90'],
  'Fiat': ['124 Spider', '147', '500', '500e', 'Argo', 'Brava', 'Bravo', 'Cronos', 'Doblò', 'Ducato', 'Elba', 'Fastback', 'Fiorino', 'Freemont', 'Grand Siena', 'Idea', 'Linea', 'Marea', 'Mobi', 'Palio', 'Palio Weekend', 'Premio', 'Pulse', 'Punto', 'Scudo', 'Siena', 'Stilo', 'Strada', 'Tempra', 'Tipo', 'Titano', 'Toro', 'Uno', 'Uno Mille'],
  'Ford': ['Belina', 'Bronco', 'Bronco Sport', 'Corcel', 'Courier', 'Del Rey', 'EcoSport', 'Edge', 'Escort', 'F-150', 'F-250', 'F-1000', 'Fiesta', 'Fiesta Sedan', 'Focus', 'Focus Sedan', 'Fusion', 'Ka', 'Ka Sedan', 'Maverick', 'Mondeo', 'Mustang', 'Mustang Mach-E', 'Pampa', 'Ranger', 'Territory', 'Transit', 'Verona'],
  'Foton': ['Aumark', 'Tunland'],
  'GAC': ['Aion ES', 'Aion V', 'Aion Y', 'GS4', 'Hyptec HT'],
  'Geely': ['EX5', 'EX2'],
  'GWM': ['Haval H2', 'Haval H6', 'Haval H6 GT', 'Haval H9', 'Ora 03', 'Poer', 'Tank 300', 'Wingle'],
  'Gurgel': ['BR-800', 'Supermini', 'X-12'],
  'Honda': ['Accord', 'City', 'City Hatch', 'Civic', 'Civic Si', 'Civic Type R', 'CR-V', 'Fit', 'HR-V', 'WR-V', 'ZR-V'],
  'Hyundai': ['Azera', 'Creta', 'Elantra', 'Equus', 'Genesis', 'Grand Santa Fe', 'HB20', 'HB20S', 'HB20X', 'HR', 'i30', 'i30 CW', 'Ioniq', 'Ioniq 5', 'ix35', 'Kona', 'Palisade', 'Santa Fe', 'Sonata', 'Tucson', 'Veloster', 'Vera Cruz'],
  'Iveco': ['Daily'],
  'JAC': ['E-J7', 'E-JS1', 'E-JS4', 'E-JV5.5', 'iEV40', 'J2', 'J3', 'J5', 'J6', 'T40', 'T5', 'T50', 'T6', 'T60', 'T8', 'T80'],
  'Jaecoo': ['7'],
  'Jaguar': ['E-Pace', 'F-Pace', 'F-Type', 'I-Pace', 'XE', 'XF', 'XJ'],
  'Jeep': ['Avenger', 'Cherokee', 'Commander', 'Compass', 'Gladiator', 'Grand Cherokee', 'Renegade', 'Wrangler'],
  'Jetour': ['Dashing', 'T2', 'X70'],
  'Kia': ['Bongo', 'Cadenza', 'Carens', 'Carnival', 'Cerato', 'EV5', 'EV6', 'EV9', 'Mohave', 'Niro', 'Optima', 'Picanto', 'Rio', 'Sorento', 'Soul', 'Sportage', 'Stinger', 'Stonic'],
  'Lamborghini': ['Aventador', 'Huracán', 'Revuelto', 'Urus'],
  'Land Rover': ['Defender', 'Discovery', 'Discovery Sport', 'Freelander', 'Freelander 2', 'Range Rover', 'Range Rover Evoque', 'Range Rover Sport', 'Range Rover Velar'],
  'Leapmotor': ['B10', 'C10', 'T03'],
  'Lexus': ['CT 200h', 'ES', 'IS', 'LS', 'LX', 'NX', 'RX', 'RZ', 'UX'],
  'Lifan': ['320', '530', 'X60', 'X80'],
  'Mahindra': ['Pik-Up', 'Scorpio', 'XUV500'],
  'Maserati': ['Ghibli', 'GranTurismo', 'Grecale', 'Levante', 'MC20', 'Quattroporte'],
  'Mazda': ['CX-5', 'CX-7', 'CX-9', 'Mazda3', 'Mazda6', 'MX-5', 'RX-8'],
  'McLaren': ['570S', '720S', '750S', 'Artura', 'GT'],
  'Mercedes-Benz': ['A 200', 'A 250', 'A 35 AMG', 'A 45 AMG', 'AMG GT', 'B 200', 'C 180', 'C 200', 'C 250', 'C 300', 'C 43 AMG', 'C 63 AMG', 'CLA 200', 'CLA 250', 'CLA 45 AMG', 'CLS', 'E 250', 'E 300', 'E 350', 'EQA', 'EQB', 'EQC', 'EQE', 'EQS', 'G 63 AMG', 'GLA 200', 'GLA 250', 'GLB 200', 'GLC 220d', 'GLC 250', 'GLC 300', 'GLE 350', 'GLE 400', 'GLS', 'S 500', 'SL', 'SLK', 'Sprinter', 'Vito'],
  'MG': ['MG4', 'Cyberster', 'ZS'],
  'Mini': ['Aceman', 'Cabrio', 'Clubman', 'Cooper', 'Cooper S', 'Countryman', 'John Cooper Works'],
  'Mitsubishi': ['ASX', 'Eclipse Cross', 'L200', 'L200 Triton', 'Lancer', 'Lancer Evolution', 'Outlander', 'Outlander Sport', 'Pajero', 'Pajero Dakar', 'Pajero Full', 'Pajero Sport', 'Pajero TR4'],
  'Neta': ['Aya', 'X'],
  'Nissan': ['350Z', 'Frontier', 'GT-R', 'Kicks', 'Leaf', 'Livina', 'March', 'Pathfinder', 'Sentra', 'Tiida', 'Versa', 'X-Trail'],
  'Omoda': ['5', 'E5'],
  'Peugeot': ['106', '206', '206 SW', '207', '207 SW', '207 Passion', '208', '2008', '3008', '306', '307', '308', '405', '406', '407', '408', '5008', 'Boxer', 'e-208', 'e-2008', 'Expert', 'Hoggar', 'Partner', 'RCZ'],
  'Porsche': ['718 Boxster', '718 Cayman', '911', 'Cayenne', 'Macan', 'Panamera', 'Taycan'],
  'Ram': ['1500', '2500', '3500', 'Classic', 'Dakota', 'Rampage'],
  'Renault': ['Captur', 'Clio', 'Duster', 'Duster Oroch', 'Fluence', 'Kangoo', 'Kardian', 'Kwid', 'Kwid E-Tech', 'Logan', 'Master', 'Mégane', 'Mégane E-Tech', 'Oroch', 'Sandero', 'Sandero RS', 'Sandero Stepway', 'Scénic', 'Stepway', 'Symbol', 'Twingo', 'Zoe'],
  'Rolls-Royce': ['Cullinan', 'Ghost', 'Phantom', 'Spectre', 'Wraith'],
  'Seat': ['Córdoba', 'Ibiza', 'Leon'],
  'Smart': ['Fortwo'],
  'SsangYong': ['Actyon', 'Korando', 'Kyron', 'Rexton', 'Tivoli'],
  'Subaru': ['BRZ', 'Forester', 'Impreza', 'Legacy', 'Outback', 'Tribeca', 'WRX', 'XV'],
  'Suzuki': ['Grand Vitara', 'Jimny', 'Jimny Sierra', 'S-Cross', 'SX4', 'Swift', 'Vitara'],
  'Toyota': ['Bandeirante', 'Camry', 'Corolla', 'Corolla Cross', 'Corolla Fielder', 'Etios', 'Etios Sedan', 'GR Corolla', 'GR Yaris', 'Hilux', 'Hilux SW4', 'Land Cruiser', 'Land Cruiser Prado', 'Prius', 'RAV4', 'Yaris', 'Yaris Cross', 'Yaris Sedan'],
  'Troller': ['Pantanal', 'T4'],
  'Volkswagen': ['Amarok', 'Bora', 'Brasília', 'CrossFox', 'Delivery', 'Fox', 'Fusca', 'Gol', 'Golf', 'Golf GTI', 'ID.4', 'ID.Buzz', 'Jetta', 'Jetta GLI', 'Kombi', 'Nivus', 'Parati', 'Passat', 'Passat Variant', 'Polo', 'Polo Sedan', 'Quantum', 'Santana', 'Saveiro', 'Space Cross', 'SpaceFox', 'T-Cross', 'Taos', 'Tera', 'Tiguan', 'Tiguan Allspace', 'Touareg', 'Up!', 'Virtus', 'Voyage'],
  'Volvo': ['C30', 'C40', 'EC40', 'EX30', 'EX40', 'EX90', 'S40', 'S60', 'S80', 'S90', 'V40', 'V60', 'XC40', 'XC60', 'XC70', 'XC90'],
  'Zeekr': ['001', '7X', 'X'],
};

export const marcas = Object.keys(catalogo);

// Casa a marca sem diferenciar maiúsculas e acentos ("citroen" → Citroën).
export const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const achar = (chaves: string[], nome: string) => chaves.find(c => normalizar(c) === normalizar(nome)) ?? '';
export const modelosDa = (marca: string) => catalogo[achar(marcas, marca)] ?? [];

// Versões da tabela FIPE, geradas por scripts/gerar-versoes.mjs. O arquivo é
// grande, então o formulário carrega sob demanda.
export type Versoes = Record<string, Record<string, string[]>>;
export function versoesDa(tabela: Versoes, marca: string, modelo: string) {
  const daMarca = tabela[achar(Object.keys(tabela), marca)] ?? {};
  return daMarca[achar(Object.keys(daMarca), modelo)] ?? [];
}
