# Privacy Policy / Политика конфиденциальности

**Last updated / Последнее обновление: 19 December 2026**

[English](#english) · [Русский](#русский)

## English

### About this policy

This policy describes how ATL Launcher, an independent Minecraft: Java Edition launcher for Windows maintained by the owner of [Kingo0off/ATL-Launcher](https://github.com/Kingo0off/ATL-Launcher), handles information. It describes the launcher itself, not independent mods, Minecraft servers or other third-party services. Their own privacy notices apply.

### Information used and stored

- **Microsoft sign-in:** when you choose Microsoft sign-in, authentication takes place through Microsoft. The launcher receives and uses the tokens and information needed to authenticate with Xbox and Minecraft services, check entitlement and obtain the Minecraft profile, including the player name and UUID. The launcher does not ask you to enter your Microsoft password into the launcher. Availability of Microsoft sign-in depends on the application's configuration and approval.
- **Account data:** the launcher stores account type, Minecraft player name, UUID, access token, and, for Microsoft accounts, a refresh token and expiry time in `%APPDATA%\ATL Launcher\accounts.json`. This file is stored locally **without encryption by the launcher**. For Ely.by, this file also contains the client token.
- **Ely.by sign-in:** if you select Ely.by, the launcher sends your username or email, password and optional two-factor code directly to Ely.by over HTTPS. The launcher does not save the password or code. It contacts Ely.by to validate or refresh your session and uses your player name to request your avatar. The game uses authlib-injector for this provider.
- **Launcher and game data:** settings, selected account, instance configuration, installed content, game worlds, screenshots, skins and caches are stored on your computer. Game and launcher logs may contain player names, file paths, server addresses and diagnostic details. Logs and screenshots can contain personal information depending on your use.
- **Network requests:** when you use a service, the provider receives network information such as your IP address and the request details necessary to provide its service. For example, searches and downloads send search terms and project/version information to the selected catalog. Microsoft/Xbox/Minecraft authentication exchanges the relevant authorization data with those services.

### Services and sharing

Depending on the features you use, ATL Launcher connects to Microsoft, Xbox and Minecraft/Mojang services for sign-in and game resources; Modrinth and CurseForge for content; Fabric, Quilt, Forge, NeoForge and related metadata/download services for loaders; and GitHub for updates and release notes. Opening Boosty or another external link takes you to that service. Providers operate under their own privacy policies.

The optional multiplayer room feature establishes a connection between participants, directly where possible or through Iroh's public relay infrastructure otherwise. Participants and network providers can receive connection information such as IP addresses; Minecraft game traffic is exchanged with the peers or server you connect to. The tunnel encrypts traffic in transit. Mods, game servers and content you choose can process and transmit additional information outside ATL Launcher's control.

When exporting a .mrpack with link lookup enabled, the launcher sends file hashes to Modrinth to find matching downloads. Files without a match are included in the archive. Optional mod settings and scripts can contain private information. Review the archive before sharing it.

### ATL Friends, Sync, profiles and diagnostics

ATL Friends is optional and initially off. Enabling it creates a device identity shared by accounts on this installation. The public code is used for requests. The private key in `friends.key` and the contact list, aliases, blocked codes, sharing preferences and online setting in `friends.json` remain local. Pending requests are stored locally as public device codes in `friends-inbox.json` until accepted, dismissed or reset. Keep these files private. The key is not encrypted by the launcher. Connections use Iroh discovery, direct connections and relays. Peers and network providers may see IP addresses and the public device identifier. While enabled, approved contacts can see your current nickname, an 8×8 pixel avatar from your skin, status, frame color and running instance name. You can optionally share your favorite instance name, total playtime and number of sessions with confirmed friends. Separately, if you enable profile lookup by code, anyone with your ATL Friends code who is not blocked can see your active nickname, status and frame color while you are online. You can also let confirmed friends view your custom banner. It is sent on a separate profile request and is never part of public code lookup. Code lookup, statistics and banner sharing are off by default for each account. Looking up a profile does not send a friend request. A room invitation shares a room code with the selected contact. Close the room to invalidate its code.

ATL Sync shares the selected instance name, Minecraft and loader versions, active mod filenames, checksums and available CurseForge file IDs with the selected contact. Updates are shared while enabled. Installing a copy queries the catalogs using hashes or file IDs. Worlds, account tokens, configs and logs are not included. Going offline stops connections. Resetting the code removes the contact list and key. Previously received copies remain on the recipient's device.

Profile settings, banners and per-account playtime history are stored under `players` in the data directory. Removing an account does not erase this history. To erase it, close the launcher and remove the corresponding player folder. Custom covers are stored with their instances. ATL Doctor analyzes logs and mod metadata locally. Optional startup probes run installed mods in temporary game folders without copying worlds. Normal sign-in, downloads and third-party mod connections may occur. The launcher attempts to remove the test folders after each probe.

### Retention, access and deletion

Local data remains on your computer until you remove it. In the account menu you can remove a saved account. In **Settings → Data**, you can open the data folder; the danger-zone action can remove launcher data, including accounts, instances and worlds. Back up anything you want to keep first. Removing only `ATL-Launcher.exe` does **not** remove this data folder. Removing a local account does not itself revoke permissions at Microsoft; review or revoke connected-app access in your Microsoft account's privacy/security settings.

Deleting local files does not delete information held by third-party services, game servers, peers or copies you have shared. Contact the relevant provider about information it holds.

### Security and contact

Protect access to your Windows account and device. Do not send `accounts.json`, tokens or unredacted logs to anyone; review screenshots and logs before sharing them. Internet connections and third-party services have their own risks.

For privacy questions or requests concerning ATL Launcher, contact the maintainer through [GitHub Issues](https://github.com/Kingo0off/ATL-Launcher/issues). **Issues are public:** do not post passwords, tokens, private logs or other sensitive information there.

This policy may change as the launcher changes; the date above identifies this version. Microsoft, Mojang and the other service providers are independent of ATL Launcher.

## Русский

### О политике

Эта политика описывает обработку информации в ATL Launcher — независимом лаунчере Minecraft: Java Edition для Windows, который поддерживает владелец репозитория [Kingo0off/ATL-Launcher](https://github.com/Kingo0off/ATL-Launcher). Она относится к самому лаунчеру; у модов, игровых серверов и сторонних сервисов могут быть собственные правила.

### Какие данные используются и хранятся

- **Вход Microsoft:** если пользователь выбирает вход Microsoft, авторизация проходит через Microsoft. Лаунчер получает и использует токены и сведения, необходимые для авторизации в Xbox и Minecraft, проверки права на игру и получения игрового профиля, включая ник и UUID. Лаунчер не просит вводить пароль Microsoft в свой интерфейс. Доступность входа Microsoft зависит от настройки и одобрения приложения.
- **Аккаунт:** тип аккаунта, ник Minecraft, UUID, токен доступа, а для Microsoft также токен обновления и время окончания действия хранятся в `%APPDATA%\ATL Launcher\accounts.json`. Лаунчер хранит этот файл на компьютере **без собственного шифрования**. Для Ely.by в нём также хранится токен клиента.
- **Вход через Ely.by:** при выборе Ely.by лаунчер отправляет ник или адрес почты, пароль и код двухфакторной защиты (если он указан) напрямую в Ely.by по HTTPS. Лаунчер не сохраняет пароль и код. Для проверки и обновления сессии он обращается к Ely.by, а для загрузки аватара передаёт сервису ник. При запуске игры с этим аккаунтом используется authlib-injector.
- **Данные лаунчера и игры:** настройки, выбранный аккаунт, конфигурации сборок, установленные материалы, миры, скриншоты, скины и кэш хранятся на компьютере пользователя. В журналах игры и лаунчера могут быть ники, пути к файлам, адреса серверов и сведения об ошибках. В зависимости от использования журналы и скриншоты могут содержать личную информацию.
- **Сетевые запросы:** при использовании сервиса его поставщик получает сетевые сведения, например IP-адрес, и данные запроса, необходимые для работы сервиса. Так, поисковый запрос и сведения о проекте и версии отправляются в выбранный каталог. При авторизации необходимые данные передаются сервисам Microsoft, Xbox и Minecraft.

### Сторонние сервисы и передача данных

В зависимости от используемых функций ATL Launcher обращается к Microsoft, Xbox и Minecraft/Mojang для входа и загрузки игровых ресурсов; к Modrinth и CurseForge — за материалами; к сервисам Fabric, Quilt, Forge, NeoForge и связанным серверам — за загрузчиками; к GitHub — за обновлениями и новостями. При переходе на Boosty или по другой внешней ссылке открывается соответствующий сервис. У поставщиков действуют собственные политики конфиденциальности.

Необязательная функция комнат соединяет участников напрямую, если возможно, или через публичную инфраструктуру реле Iroh. Участники и сетевые поставщики могут получать данные соединения, например IP-адреса; игровой трафик Minecraft передаётся участникам или серверу, к которым подключается пользователь. Туннель шифрует передаваемый трафик. Моды, игровые серверы и выбранные материалы могут отдельно обрабатывать и передавать данные вне контроля ATL Launcher.

При экспорте .mrpack с поиском ссылок лаунчер отправляет в Modrinth хеши файлов. Файлы без совпадений включаются в архив целиком. Настройки модов и скрипты, которые можно добавить по желанию, могут содержать личные данные. Проверь архив перед отправкой.

### ATL Friends, Sync, профиль и диагностика

ATL Friends изначально выключен. При включении создаётся общий для аккаунтов этой установки код устройства. Для заявок нужен только публичный код. Закрытый ключ хранится без шифрования в `friends.key`, контакты, псевдонимы, заблокированные коды, настройки сети и доступа к сборкам — в `friends.json`. Коды устройств из входящих заявок хранятся локально в `friends-inbox.json` до принятия, отклонения заявки или сброса кода. Не передавай эти файлы другим людям. Используются обнаружение устройств, прямые соединения и ретрансляторы Iroh. Участники и сетевые провайдеры могут видеть IP-адреса и публичный код устройства. Пока функция включена, подтверждённые друзья видят текущий ник, аватар из скина размером 8×8 пикселей, статус, цвет рамки и название запущенной сборки. Можно отдельно разрешить друзьям видеть название любимой сборки, суммарное время в игре и число сессий. Если разрешить просмотр профиля по коду ATL Friends, пока ты в сети, любой незаблокированный пользователь с этим кодом сможет увидеть ник активного аккаунта, статус и цвет рамки. Можно отдельно разрешить подтверждённым друзьям видеть баннер. Он передаётся по запросу при открытии профиля и недоступен при публичном поиске по коду. Поиск по коду, показ статистики и баннера по умолчанию выключены для каждого аккаунта. Просмотр профиля не отправляет заявку в друзья. Приглашение передаёт другу код комнаты. Закрой комнату, чтобы код перестал действовать.

ATL Sync передаёт выбранному другу название сборки, версии Minecraft и загрузчика, имена и контрольные суммы активных модов, а также доступные идентификаторы файлов CurseForge. Пока доступ открыт, список обновляется. При установке копии лаунчер запрашивает файлы в каталогах по хешам или идентификаторам. Миры, токены, конфигурации и журналы в обмен не входят. Выход из сети останавливает соединения. Сброс кода удаляет ключ и контакты. Уже полученные копии остаются у друга.

Настройки профиля, баннер и история игрового времени для каждого аккаунта хранятся в каталоге `players` в папке данных. Чтобы удалить историю, закрой лаунчер и удали соответствующую папку игрока. При удалении аккаунта история сохраняется. Обложки хранятся в папках сборок. ATL Doctor анализирует журнал и сведения о модах локально. При дополнительной проверке установленные моды запускаются во временных папках без копирования миров. Возможны обычные обращения для входа, загрузок и подключения сторонних модов. После каждой проверки лаунчер пытается удалить тестовую папку.

### Хранение, доступ и удаление

Локальные данные остаются на компьютере до их удаления. Сохранённый аккаунт можно убрать через меню аккаунтов. В разделе **«Настройки → Данные»** можно открыть папку данных; действие в опасной зоне может удалить данные лаунчера, включая аккаунты, сборки и миры. Сначала сохрани резервную копию нужных файлов. Удаление только `ATL-Launcher.exe` **не удаляет** папку данных. Удаление локального аккаунта само по себе не отзывает доступ у Microsoft: проверить или отозвать доступ приложения можно в настройках конфиденциальности и безопасности аккаунта Microsoft.

Удаление локальных файлов не удаляет данные у сторонних сервисов, игровых серверов, других участников и в копиях, которыми пользователь поделился. За удалением данных у стороннего поставщика обращайся к нему.

### Безопасность и связь

Защищай доступ к учётной записи Windows и компьютеру. Не отправляй никому `accounts.json`, токены и журналы без проверки; перед публикацией проверяй скриншоты и логи. Интернет-соединения и сторонние сервисы имеют собственные риски.

По вопросам конфиденциальности ATL Launcher можно связаться с разработчиком через [GitHub Issues](https://github.com/Kingo0off/ATL-Launcher/issues). **Обращения публичные:** не публикуй там пароли, токены, личные журналы и другие конфиденциальные данные.

Политика может меняться вместе с лаунчером; дата этой версии указана в начале документа. Microsoft, Mojang и другие поставщики сервисов независимы от ATL Launcher.
