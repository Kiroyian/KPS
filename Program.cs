
using ModelContextProtocol.AspNetCore;
using ModelContextProtocol.Server;

var builder = WebApplication.CreateBuilder(args);

// HTTP client for communicating with the existing Express backend
builder.Services.AddHttpClient("KPSExpress", client =>
{
    var baseUrl = builder.Configuration["ExpressApi:BaseUrl"]
        ?? throw new InvalidOperationException(
            "ExpressApi:BaseUrl is missing from configuration.");

    client.BaseAddress = new Uri(baseUrl);
    client.Timeout = TimeSpan.FromSeconds(30);
});

// Register the MCP server and HTTP transport
builder.Services
    .AddMcpServer()
    .WithHttpTransport(options =>
    {
        options.SessionMode = HttpServerSessionMode.Stateless;
    })
    .WithToolsFromAssembly();

var app = builder.Build();

// Expose the MCP endpoint
app.MapMcp();

// Run the MCP server on port 3001
app.Run("http://localhost:3001");
