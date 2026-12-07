# Privacy Policy / Политика конфиденциальности

**Last updated / Последнее обновление: 7 December 2026**

[English](#english) · [Русский](#русский)

## English

### About this policy

This policy describes how ATL Launcher, an independent Minecraft: Java Edition launcher for Windows maintained by the owner of [Kingo0off/ATL-Launcher](https://github.com/Kingo0off/ATL-Launcher), handles information. It describes the launcher itself, not independent mods, Minecraft servers or other third-party services. Their own privacy notices apply.

### Information used and stored

- **Microsoft sign-in:** when you choose Microsoft sign-in, authentication takes place through Microsoft. The launcher receives and uses the tokens and information needed to authenticate with Xbox and Minecraft services, check entitlement and obtain the Minecraft profile, including the player name and UUID. The launcher does not ask you to enter your Microsoft password into the launcher. Availability of Microsoft sign-in depends on the application's configuration and approval.
- **Account data:** the launcher stores account type, Minecraft player name, UUID, access token, and, for Microsoft accounts, a refresh token and expiry time in `%APPDATA%\ATL Launcher\accounts.json`. This file is stored locally **without encryption by the launcher**. Older Ely.by account records may remain there until removed. Ely.by sign-in is currently disabled.
- **Launcher and game data:** settings, selected account, instance configuration, installed content, game worlds, screenshots, skins and caches are stored on your computer. Game and launcher logs may contain player names, file paths, server addresses and diagnostic details. Logs and screenshots can contain personal information depending on your use.
- **Network requests:** when you use a service, the provider receives network information such as your IP address and the request details necessary to provide its service. For example, searches and downloads send search terms and project/version information to the selected catalog. Microsoft/Xbox/Minecraft authentication exchanges the relevant authorization data with those services.

### Services and sharing

Depending on the features you use, ATL Launcher connects to Microsoft, Xbox and Minecraft/Mojang services for sign-in and game resources; Modrinth and CurseForge for content; Fabric, Quilt, Forge, NeoForge and related metadata/download services for loaders; and GitHub for updates and release notes. Opening Boosty or another external link takes you to that service. Providers operate under their own privacy policies.

The optional multiplayer room feature establishes a connection between participants, directly where possible or through Iroh's public relay infrastructure otherwise. Participants and network providers can receive connection information such as IP addresses; Minecraft game traffic is exchanged with the peers or server you connect to. The tunnel encrypts traffic in transit. Mods, game servers and content you choose can process and transmit additional information outside ATL Launcher's control.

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
- **Аккаунт:** тип аккаунта, ник Minecraft, UUID, токен доступа, а для Microsoft также токен обновления и время окончания действия хранятся в `%APPDATA%\ATL Launcher\accounts.json`. Лаунчер хранит этот файл на компьютере **без собственного шифрования**. Старые записи Ely.by могут оставаться в файле до удаления; новый вход через Ely.by сейчас отключён.
- **Данные лаунчера и игры:** настройки, выбранный аккаунт, конфигурации сборок, установленные материалы, миры, скриншоты, скины и кэш хранятся на компьютере пользователя. В журналах игры и лаунчера могут быть ники, пути к файлам, адреса серверов и сведения об ошибках. В зависимости от использования журналы и скриншоты могут содержать личную информацию.
- **Сетевые запросы:** при использовании сервиса его поставщик получает сетевые сведения, например IP-адрес, и данные запроса, необходимые для работы сервиса. Так, поисковый запрос и сведения о проекте и версии отправляются в выбранный каталог. При авторизации необходимые данные передаются сервисам Microsoft, Xbox и Minecraft.

### Сторонние сервисы и передача данных

В зависимости от используемых функций ATL Launcher обращается к Microsoft, Xbox и Minecraft/Mojang для входа и загрузки игровых ресурсов; к Modrinth и CurseForge — за материалами; к сервисам Fabric, Quilt, Forge, NeoForge и связанным серверам — за загрузчиками; к GitHub — за обновлениями и новостями. При переходе на Boosty или по другой внешней ссылке открывается соответствующий сервис. У поставщиков действуют собственные политики конфиденциальности.

Необязательная функция комнат соединяет участников напрямую, если возможно, или через публичную инфраструктуру реле Iroh. Участники и сетевые поставщики могут получать данные соединения, например IP-адреса; игровой трафик Minecraft передаётся участникам или серверу, к которым подключается пользователь. Туннель шифрует передаваемый трафик. Моды, игровые серверы и выбранные материалы могут отдельно обрабатывать и передавать данные вне контроля ATL Launcher.

### Хранение, доступ и удаление

Локальные данные остаются на компьютере до их удаления. Сохранённый аккаунт можно убрать через меню аккаунтов. В разделе **«Настройки → Данные»** можно открыть папку данных; действие в опасной зоне может удалить данные лаунчера, включая аккаунты, сборки и миры. Сначала сохрани резервную копию нужных файлов. Удаление только `ATL-Launcher.exe` **не удаляет** папку данных. Удаление локального аккаунта само по себе не отзывает доступ у Microsoft: проверить или отозвать доступ приложения можно в настройках конфиденциальности и безопасности аккаунта Microsoft.

Удаление локальных файлов не удаляет данные у сторонних сервисов, игровых серверов, других участников и в копиях, которыми пользователь поделился. За удалением данных у стороннего поставщика обращайся к нему.

### Безопасность и связь

Защищай доступ к учётной записи Windows и компьютеру. Не отправляй никому `accounts.json`, токены и журналы без проверки; перед публикацией проверяй скриншоты и логи. Интернет-соединения и сторонние сервисы имеют собственные риски.

По вопросам конфиденциальности ATL Launcher можно связаться с разработчиком через [GitHub Issues](https://github.com/Kingo0off/ATL-Launcher/issues). **Обращения публичные:** не публикуй там пароли, токены, личные журналы и другие конфиденциальные данные.

Политика может меняться вместе с лаунчером; дата этой версии указана в начале документа. Microsoft, Mojang и другие поставщики сервисов независимы от ATL Launcher.
