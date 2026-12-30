using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TeamWorkspace.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddNetLab : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "NetProjects",
                schema: "tw",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ProjectId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    WorkspaceId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    TopologyJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ConfigsJson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Physical3dJson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ShareToken = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_NetProjects", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_NetProjects_ProjectId",
                schema: "tw",
                table: "NetProjects",
                column: "ProjectId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_NetProjects_ShareToken",
                schema: "tw",
                table: "NetProjects",
                column: "ShareToken",
                unique: true,
                filter: "[ShareToken] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "NetProjects",
                schema: "tw");
        }
    }
}
