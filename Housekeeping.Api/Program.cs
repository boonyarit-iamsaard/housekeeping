using Housekeeping.Api.Data;

var builder = WebApplication.CreateBuilder(args);

builder.AddServiceDefaults();
builder.AddNpgsqlDbContext<HousekeepingDbContext>("housekeepingdb");
builder.Services.AddOpenApi();

var app = builder.Build();

app.MapDefaultEndpoints();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.MapGet("/api/status", async (HousekeepingDbContext db) =>
    {
        var databaseConnected = await db.Database.CanConnectAsync();
        return Results.Ok(
            new
            {
                status = "ok",
                databaseConnected,
                timestamp = DateTimeOffset.UtcNow,
            }
        );
    })
    .WithName("GetStatus");

await app.RunAsync();
