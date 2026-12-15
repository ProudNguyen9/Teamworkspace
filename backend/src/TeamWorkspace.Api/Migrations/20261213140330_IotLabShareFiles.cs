using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TeamWorkspace.Api.Migrations
{
    /// <inheritdoc />
    public partial class IotLabShareFiles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "ShareToken",
                table: "IotProjects",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SketchFilesJson",
                table: "IotProjects",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_IotProjects_ShareToken",
                table: "IotProjects",
                column: "ShareToken",
                unique: true,
                filter: "[ShareToken] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_IotProjects_ShareToken",
                table: "IotProjects");

            migrationBuilder.DropColumn(
                name: "ShareToken",
                table: "IotProjects");

            migrationBuilder.DropColumn(
                name: "SketchFilesJson",
                table: "IotProjects");
        }
    }
}
