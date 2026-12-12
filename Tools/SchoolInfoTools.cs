
using ModelContextProtocol.Server;
using System.ComponentModel;

[McpServerToolType]
public static class SchoolInfoTools
{
    [McpServerTool(Name = "get_school_info")]
    [Description("Returns general information about Karero Comprehensive School, including its location, history and education levels.")]
    public static object GetSchoolInfo()
    {
        return new
        {
            schoolName = "Karero Comprehensive School",
            institutionType = "Public school",
            location = "Namanga Town, Kajiado County, Kenya",
            established = 2005,
            initialEnrollment = 80,
            educationLevels = new[]
            {
                "Early Childhood Education",
                "Primary School",
                "Junior School"
            }
        };
    }
}
