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

app.MapGet("/api/status", async (HousekeepingDbContext db, CancellationToken cancellationToken) =>
    {
        // Connection retries can outlast the caller, so stop waiting and report disconnected.
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(3));

        bool databaseConnected;
        try
        {
            databaseConnected = await db.Database.CanConnectAsync(timeout.Token);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            databaseConnected = false;
        }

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
