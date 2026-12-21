using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TeamWorkspace.Api.Migrations
{
    /// <inheritdoc />
    public partial class GitWebhookLinks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "WebhookSecret",
                table: "RepoConnections",
                type: "nvarchar(512)",
                maxLength: 512,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "Kind",
                table: "ItemExternalRefs",
                type: "nvarchar(512)",
                maxLength: 512,
                nullable: false,
                defaultValue: "issue");

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "ItemExternalRefs",
                type: "nvarchar(512)",
                maxLength: 512,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "WebhookSecret",
                table: "RepoConnections");

            migrationBuilder.DropColumn(
                name: "Kind",
                table: "ItemExternalRefs");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "ItemExternalRefs");
        }
    }
}
