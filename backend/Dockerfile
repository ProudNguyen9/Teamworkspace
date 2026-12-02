# Backend API — multi-stage .NET 10 build.
# Build context phải là thư mục backend/ vì các project reference lẫn nhau trong src/.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# copy csproj trước để tận dụng layer cache cho restore
COPY src/TeamWorkspace.Api/TeamWorkspace.Api.csproj src/TeamWorkspace.Api/
COPY src/TeamWorkspace.Modules.Identity/TeamWorkspace.Modules.Identity.csproj src/TeamWorkspace.Modules.Identity/
COPY src/TeamWorkspace.Modules.Workspaces/TeamWorkspace.Modules.Workspaces.csproj src/TeamWorkspace.Modules.Workspaces/
COPY src/TeamWorkspace.Modules.Work/TeamWorkspace.Modules.Work.csproj src/TeamWorkspace.Modules.Work/
COPY src/TeamWorkspace.Modules.Collab/TeamWorkspace.Modules.Collab.csproj src/TeamWorkspace.Modules.Collab/
COPY src/TeamWorkspace.Modules.Platform/TeamWorkspace.Modules.Platform.csproj src/TeamWorkspace.Modules.Platform/
COPY src/TeamWorkspace.SharedKernel/TeamWorkspace.SharedKernel.csproj src/TeamWorkspace.SharedKernel/
RUN dotnet restore src/TeamWorkspace.Api/TeamWorkspace.Api.csproj

COPY src/ src/
RUN dotnet publish src/TeamWorkspace.Api/TeamWorkspace.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "TeamWorkspace.Api.dll"]
