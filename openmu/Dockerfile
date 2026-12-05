# The official OpenMU image plus our plugins: one extra folder and a startup hook, nothing of OpenMU rebuilt.
ARG OPENMU_IMAGE=munique/openmu:0.9.10

FROM ${OPENMU_IMAGE} AS openmu

FROM mcr.microsoft.com/dotnet/sdk:10.0-alpine AS build
COPY --from=openmu /app /openmu
WORKDIR /src
COPY plugins/ ./
ARG SHOP_EXPANSIONS=false
ARG WORLD_EVENT_SCHEDULE=false
ARG BOSS_REWARDS=false
ARG AUTO_PARTY=false
ARG GUILD_RECRUITMENT=false
ARG VIP_TIERS=false
RUN dotnet publish MuPlugins.csproj -c Release -o /out -p:OpenMuDir=/openmu -p:ShopExpansions=$SHOP_EXPANSIONS -p:WorldEventSchedule=$WORLD_EVENT_SCHEDULE -p:BossRewards=$BOSS_REWARDS -p:AutoParty=$AUTO_PARTY -p:GuildRecruitment=$GUILD_RECRUITMENT -p:VipTiers=$VIP_TIERS

FROM ${OPENMU_IMAGE}
COPY --from=build /out/MUnique.OpenMU.MuPlugins.dll /out/Serilog.Formatting.Compact.dll /app/plugins/
COPY appsettings.Production.json /app/
ENV DOTNET_STARTUP_HOOKS=/app/plugins/MUnique.OpenMU.MuPlugins.dll
