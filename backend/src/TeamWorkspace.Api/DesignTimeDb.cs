using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Api;

/// <summary>Factory cho dotnet-ef: dùng cùng bộ module với runtime để snapshot migration khớp model thật.</summary>
public sealed class DesignTimeDbFactory : IDesignTimeDbContextFactory<TwDbContext>
{
    public TwDbContext CreateDbContext(string[] args)
    {
        var modules = new IModule[]
        {
            new Modules.Identity.IdentityModule(),
            new Modules.Workspaces.WorkspacesModule(),
            new Modules.Work.WorkModule(),
            new Modules.Collab.CollabModule(),
            new Modules.Platform.PlatformModule(),
            new Modules.IotLab.IotLabModule(),
            new Modules.NetLab.NetLabModule(),
            new Modules.SkillBridgeLink.SkillBridgeLinkModule(),
        };
        var options = new DbContextOptionsBuilder<TwDbContext>()
            .UseSqlServer(
                "Server=(localdb)\\MSSQLLocalDB;Database=DNTUTeamWorkspace;Trusted_Connection=True;Encrypt=False;TrustServerCertificate=True",
                b => b.MigrationsAssembly("TeamWorkspace.Api").MigrationsHistoryTable(TwDbContext.MigrationsHistoryTable, TwDbContext.Schema))
            .Options;
        return new TwDbContext(options, modules);
    }
}
