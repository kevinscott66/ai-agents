import{expect,test}from'bun:test';
import{analyzeGuideStep}from'../lib/activity-guide-risks.ts';
test('setup signatures and wallet names share an explicit interpretation without rewriting text',()=>{
 for(const name of ['MetaMask','SubWallet','Rabby','Phantom']){
  const text='Подключаем '+name+' и подписываем setup message для настройки.';
  expect(analyzeGuideStep(text)).toEqual({required:['wallet','transaction'],disclosed:['wallet','transaction']});expect(text).toContain(name);
 }
 expect(analyzeGuideStep('Подпишите сообщение для входа в программу.').required).toEqual(['transaction']);
 expect(analyzeGuideStep('Подписываемся на канал проекта и читаем новости.').required).toEqual([]);
});
test('inspection, nonce and passkeys cannot become transaction execution',()=>{
 for(const text of ['В QMSScan вставляем хеш транзакции и проверяем статус блока.','Проверяем подпись сообщения в обозревателе.','Создаём passkey для входа в приложение.'])expect(analyzeGuideStep(text).required).toEqual([]);
 expect(analyzeGuideStep('Сбрасываем локальные данные nonce в кошельке перед новой транзакцией.')).toEqual({required:['wallet'],disclosed:['wallet']});
 expect(analyzeGuideStep('Создаём или восстанавливаем тестовый кошелёк через passkey.').required).toEqual(['wallet']);
 for(const text of ['Отправляем новую транзакцию с тестовыми токенами.','Подтверждаем транзакцию в кошельке для тестового перевода.'])expect(analyzeGuideStep(text).required).toContain('transaction');
});
test('automatic browser or relayer action stays distinct from a manual wallet confirmation',()=>{
 const browser='Браузер автоматически подписывает платёж test FLOP за сессию.';
 expect(analyzeGuideStep(browser)).toEqual({required:['transaction'],disclosed:['transaction']});expect(browser).toContain('автоматически');
 expect(analyzeGuideStep('Браузерный кошелёк подписывает платёж test FLOP за сессию.').required).toEqual(['wallet','transaction']);
 expect(analyzeGuideStep('Транзакцию без подписи MetaMask отправляет relayer и оплачивает тестовый газ.').required).toEqual(['transaction']);
 expect(analyzeGuideStep('Кошелёк не нужен; подпись сообщения не требуется.').required).toEqual([]);
});
test('test funding is not capital and another testnet clause cannot erase real funds or fees',()=>{
 for(const text of ['Пополняем баланс тестовыми токенами из крана.','Сервис сам пополняет баланс test FLOP.','Получаем testnet INJ в Faucet.'])expect(analyzeGuideStep(text).required).not.toContain('capital');
 for(const text of ['Пополняем торговый счёт реальными средствами.','Вносим депозит для участия.','Проверяем testnet; затем оплачиваем газ в mainnet.','Получаем тестовые токены и вносим депозит реальных средств.','Открываем testnet, затем пополняем счёт реальными средствами.'])expect(analyzeGuideStep(text).required).toContain('capital');
 expect(analyzeGuideStep('Не вносим депозит и не оплачиваем газ.').required).not.toContain('capital');
 expect(analyzeGuideStep('Читаем условия депозита на странице.').required).toEqual([]);
});
test('analysis is bounded and returns isolated category arrays',()=>{
 expect(()=>analyzeGuideStep('a'.repeat(4097))).toThrow('bounded');expect(analyzeGuideStep('')).toEqual({required:[],disclosed:[]});
 const a=analyzeGuideStep('Подключаем MetaMask.');a.required.length=0;expect(analyzeGuideStep('Подключаем MetaMask.').required).toEqual(['wallet']);
});
test('real mainnet balance eligibility is capital without manufacturing a funding action',()=>{
 for(const text of ['Перед запросом проверяем, что на основном балансе кошелька есть от 0,001 ETH и активность в Ethereum Mainnet.','Для крана нужны 0,001 ETH и активность в Ethereum Mainnet.','Проверяем testnet; для допуска нужны 0.001 ETH в mainnet.']){
  const result=analyzeGuideStep(text);expect(result.required).toContain('capital');expect(result.disclosed).toContain('capital');expect(result.required).not.toContain('transaction');
 }
 for(const text of ['Проверяем баланс тестовых монет в кошельке.','Проверяем основной баланс тестовых монет в кошельке.','Для крана нужны 0,001 test ETH в Testnet.','Для mainnet не нужны 0,001 ETH.']){
  const result=analyzeGuideStep(text);expect(result.required).not.toContain('capital');expect(result.disclosed).not.toContain('capital');
 }
});

test('a negated real-funds qualifier cannot turn a test faucet into real capital',()=>{
 for(const text of ['Пополняем баланс тестовыми токенами из крана: реальные средства не нужны.','Пополняем баланс тестовыми токенами: не нужны реальные средства.']){expect(analyzeGuideStep(text).required).not.toContain('capital');expect(analyzeGuideStep(text).disclosed).not.toContain('capital');}
 expect(analyzeGuideStep('Пополняем баланс тестовыми токенами: реальные средства не нужны; затем оплачиваем комиссию в mainnet.').required).toContain('capital');
 expect(analyzeGuideStep('Получаем тестовые монеты; для крана нужны 0,001 ETH в Ethereum Mainnet.').required).toContain('capital');
});

test('real candidate button wallet and browser-signed payment wording need no invented manual action',()=>{
 const button='Нажимаем Connect → Use a passkey → Create a passkey wallet. Passkey — вход по биометрии или PIN устройства.';
 expect(analyzeGuideStep(button).disclosed).toContain('wallet');expect(analyzeGuideStep(button).required).not.toContain('transaction');
 const browser='Открываем Chat, выбираем модель и отправляем запрос. Браузер автоматически подписывает оплату тестовыми FLOP.';
 expect(analyzeGuideStep(browser).required).toEqual(['transaction']);expect(analyzeGuideStep(browser).disclosed).toContain('transaction');
});

test('payment signatures retain their real actor across word order and passive voice',()=>{
 for(const text of ['Браузер автоматически подписывает оплату тестовыми FLOP.','Оплату тестовыми FLOP браузер подписывает автоматически.','Оплата тестовыми FLOP подписывается браузером автоматически.','Сообщение настройки подписывается в кошельке MetaMask.']){expect(analyzeGuideStep(text).required).toContain('transaction');expect(analyzeGuideStep(text).disclosed).toContain('transaction');}
 for(const text of ['Подписываемся на канал, где обсуждают оплату запросов.','Оплата подписки списывается раз в месяц.','Проверяем подпись платежа в обозревателе.','Подписывать оплату не требуется.','Оплату не требуется подписывать.'])expect(analyzeGuideStep(text).required).not.toContain('transaction');
});
